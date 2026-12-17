#!/usr/bin/env python3
# Fetch a Chinese transcript for a YouTube video id via
# youtube-transcript-api. Emits a single JSON object on stdout.
#
# stdout on success:
#   {"ok": true, "lang": "zh-Hans", "auto": false,
#    "cues": [{"from_ms": 700, "to_ms": 2500, "text": "欢迎回来"}, ...]}
#
# stdout on miss (video has no zh track, disabled, etc.):
#   {"ok": false, "reason": "no-zh-transcript"}
#
# stderr carries any unexpected exception for debugging; exit code
# is always 0 for recoverable "no transcript" cases, 1 only for
# unexpected failures.

import json
import sys

import requests
from youtube_transcript_api import (
    YouTubeTranscriptApi,
    TranscriptsDisabled,
    NoTranscriptFound,
    VideoUnavailable,
)
from youtube_transcript_api._errors import IpBlocked, RequestBlocked

# Newer library versions add classes like VideoUnplayable and AgeRestricted
# that mean "YouTube won't let us fetch this specific video" — same bucket
# as VideoUnavailable for our purposes. Import defensively so older versions
# still work.
_UNAVAILABLE_NAMES = {"VideoUnplayable", "AgeRestricted"}

LANGS = ["zh-Hans", "zh-CN", "zh", "zh-Hant", "zh-TW"]

# A realistic browser UA makes datacenter IPs (GitHub Actions) look less
# obviously scraper-y to YouTube's bot heuristics. The default requests
# UA ("python-requests/...") is sometimes rate-limited more aggressively.
BROWSER_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.1 Safari/605.1.15"
)


def _session() -> requests.Session:
    s = requests.Session()
    s.headers.update(
        {
            "user-agent": BROWSER_UA,
            "accept-language": "en-US,en;q=0.9",
        }
    )
    return s


def fetch(video_id: str):
    api = YouTubeTranscriptApi(http_client=_session())
    try:
        transcript_list = api.list(video_id)
    except TranscriptsDisabled:
        return {"ok": False, "reason": "transcripts-disabled"}
    except VideoUnavailable:
        return {"ok": False, "reason": "video-unavailable"}
    except (IpBlocked, RequestBlocked):
        # Systemic signal, not a per-video failure. Caller should abort
        # the run rather than permanently blocklist this video.
        return {"ok": False, "reason": "ip-blocked"}

    picked = None
    # Manual > auto. Within a tier, follow LANGS priority, then any zh.
    for finder in (
        transcript_list.find_manually_created_transcript,
        transcript_list.find_generated_transcript,
    ):
        for lang in LANGS:
            try:
                picked = finder([lang])
                break
            except NoTranscriptFound:
                continue
        if picked:
            break
    if picked is None:
        # Last resort: any zh* in either tier.
        for t in transcript_list:
            if t.language_code and t.language_code.startswith("zh"):
                picked = t
                break

    if picked is None:
        return {"ok": False, "reason": "no-zh-transcript"}

    try:
        fetched = picked.fetch()
    except (IpBlocked, RequestBlocked):
        return {"ok": False, "reason": "ip-blocked"}
    cues = [
        {
            "from_ms": int(s.start * 1000),
            "to_ms": int((s.start + s.duration) * 1000),
            "text": s.text,
        }
        for s in fetched.snippets
        if s.text and s.text.strip()
    ]
    return {
        "ok": True,
        "lang": picked.language_code,
        "auto": picked.is_generated,
        "cues": cues,
    }


def main():
    if len(sys.argv) != 2:
        print(json.dumps({"ok": False, "reason": "usage"}))
        sys.exit(1)
    try:
        result = fetch(sys.argv[1])
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:  # noqa: BLE001
        # Catch the "this video is specifically unprocessable" family by
        # class name so the orchestrator treats them as a legitimate miss
        # (blocklist 3-strike) instead of a transient python-error.
        if type(e).__name__ in _UNAVAILABLE_NAMES:
            print(json.dumps({"ok": False, "reason": "video-unavailable"}))
            return
        print(f"UNEXPECTED: {type(e).__name__}: {e}", file=sys.stderr)
        print(json.dumps({"ok": False, "reason": "exception"}))
        sys.exit(1)


if __name__ == "__main__":
    main()
