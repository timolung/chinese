// Shared whisper + jieba + vocab + CEDICT pipeline.
// Used by scripts/import-video.mjs (one-off owner imports) and
// scripts/refresh-feed.mjs (daily GH Action autoimports).
//
// Nothing here writes to data/videos.json or data/feed.json — those
// index files are caller-managed. This module handles:
//   (1) parsing a YouTube URL
//   (2) fetching yt-dlp metadata
//   (3) downloading audio to a temp file
//   (4) running whisper-cli
//   (5) tokenizing with jieba + Simplified conversion
//   (6) resolving tokens against vocab.json and cedict.json
//   (7) writing the captions JSON file
//
// Exports:
//   parseYoutubeId(url)              → "6k2q_74kPNE" | null
//   fetchMetadata(url)               → { youtubeId, titleZh, durationS }
//   transcribeAndTokenize(url, opts) → { youtubeId, videoId, titleZh, durationS, captions }
//   writeCaptions(videoId, captions) → writes data/captions/<id>.json

import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import jieba from "nodejieba";
import * as OpenCC from "opencc-js";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CAPTIONS_DIR = join(REPO_ROOT, "data", "captions");
const VOCAB_JSON = join(REPO_ROOT, "data", "vocab.json");
const CEDICT_JSON = join(REPO_ROOT, "data", "cedict.json");
const WHISPER_MODEL = join(homedir(), ".cache", "whisper", "ggml-medium.bin");

const toSimplified = OpenCC.Converter({ from: "tw", to: "cn" });

let _vocabByText = null;
let _cedict = null;

function loadVocabByText() {
  if (_vocabByText) return _vocabByText;
  const vocab = JSON.parse(readFileSync(VOCAB_JSON, "utf8"));
  _vocabByText = new Map(vocab.map((v) => [v.simplified, v.id]));
  return _vocabByText;
}

function loadCedict() {
  if (_cedict !== null) return _cedict;
  _cedict = existsSync(CEDICT_JSON)
    ? JSON.parse(readFileSync(CEDICT_JSON, "utf8"))
    : {};
  return _cedict;
}

export function parseYoutubeId(url) {
  const m = url.match(/(?:v=|\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Shared anti-bot args for every yt-dlp call. These player clients bypass
// the current po_token requirement that blocks datacenter IPs. yt-dlp
// cycles through them and uses the first one that returns usable data.
// If/when YouTube closes this hole, swap the list for the next workaround
// (nightly yt-dlp release notes usually name the new client of the day).
export const YT_DLP_EXTRACTOR_ARGS = [
  "--extractor-args",
  "youtube:player_client=mweb,ios,tv_simply,web_safari,tv",
];

export function fetchMetadata(url) {
  const infoJson = execFileSync(
    "yt-dlp",
    ["-J", "--no-warnings", ...YT_DLP_EXTRACTOR_ARGS, url],
    { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 },
  );
  const info = JSON.parse(infoJson);
  return {
    youtubeId: info.id,
    titleZh: info.title,
    durationS: Math.round(info.duration),
    channel: info.channel ?? null,
    uploaderId: info.uploader_id ?? null,
    subtitles: info.subtitles ?? {},
    automaticCaptions: info.automatic_captions ?? {},
  };
}

// Convenience wrapper so callers outside this file can keep their arg
// ordering stable when extractor args change.
export function ytDlpArgs(...rest) {
  return [...YT_DLP_EXTRACTOR_ARGS, ...rest];
}

// Pick the best zh* subtitle track from a fetchMetadata() result.
// Returns { lang, auto } or null. Manual > auto; zh-Hans > zh-CN > zh > zh-Hant.
const SUB_LANG_PRIORITY = ["zh-Hans", "zh-CN", "zh", "zh-Hant", "zh-TW"];
export function pickZhSubtitle(meta) {
  for (const auto of [false, true]) {
    const pool = auto ? meta.automaticCaptions : meta.subtitles;
    if (!pool) continue;
    for (const lang of SUB_LANG_PRIORITY) {
      if (pool[lang] && pool[lang].length > 0) return { lang, auto };
    }
    // Any zh-prefixed variant as last resort within this tier
    for (const lang of Object.keys(pool)) {
      if (lang.startsWith("zh") && pool[lang].length > 0) {
        return { lang, auto };
      }
    }
  }
  return null;
}

function downloadAudio(url, youtubeId) {
  const audioBase = join(tmpdir(), youtubeId);
  const audioPath = `${audioBase}.wav`;
  execFileSync(
    "yt-dlp",
    [
      "-x",
      "--audio-format",
      "wav",
      "--postprocessor-args",
      "-ar 16000 -ac 1",
      "-o",
      `${audioBase}.%(ext)s`,
      "--quiet",
      "--no-warnings",
      ...YT_DLP_EXTRACTOR_ARGS,
      url,
    ],
    { stdio: ["ignore", "inherit", "inherit"] },
  );
  if (!existsSync(audioPath)) {
    throw new Error(`yt-dlp did not produce ${audioPath}`);
  }
  return audioPath;
}

function runWhisper(audioPath, youtubeId) {
  if (!existsSync(WHISPER_MODEL)) {
    throw new Error(
      `Whisper model not found at ${WHISPER_MODEL}. Run: curl -L -o ~/.cache/whisper/ggml-medium.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin`,
    );
  }
  const whisperBase = join(tmpdir(), `${youtubeId}-whisper`);
  execFileSync(
    "whisper-cli",
    ["-m", WHISPER_MODEL, "-l", "zh", "-ojf", "-of", whisperBase, audioPath],
    { stdio: ["ignore", "inherit", "inherit"] },
  );
  const whisperJsonPath = `${whisperBase}.json`;
  const out = JSON.parse(readFileSync(whisperJsonPath, "utf8"));
  return { whisperJsonPath, data: out };
}

export function tokenizeSegments(whisperData) {
  const vocabByText = loadVocabByText();
  const cedict = loadCedict();
  const cues = [];

  for (const seg of whisperData.transcription || []) {
    const segStart = (seg.offsets?.from ?? 0) / 1000;
    const segEnd = (seg.offsets?.to ?? 0) / 1000;
    const rawText = (seg.text || "").trim();
    if (!rawText) continue;
    const segText = toSimplified(rawText);

    const words = jieba.cut(segText).filter((w) => w.trim() !== "");
    const totalChars = words.reduce((n, w) => n + [...w].length, 0);
    const perChar = totalChars > 0 ? (segEnd - segStart) / totalChars : 0;

    let charIdx = 0;
    const tokens = [];
    for (const word of words) {
      const chars = [];
      for (const ch of word) {
        chars.push({
          ch,
          t_start: Number((segStart + charIdx * perChar).toFixed(3)),
        });
        charIdx++;
      }
      const vocabId = vocabByText.get(word) ?? null;
      const token = { text: word, vocab_id: vocabId, chars };
      if (!vocabId && cedict[word]) {
        token.cedict = {
          pinyin: cedict[word].pinyin,
          english: cedict[word].english.slice(0, 5),
        };
      }
      tokens.push(token);
    }

    cues.push({
      t_start: Number(segStart.toFixed(3)),
      t_end: Number(segEnd.toFixed(3)),
      tokens,
    });
  }

  return cues;
}

export function summarizeCoverage(cues) {
  const totalTokens = cues.reduce((n, c) => n + c.tokens.length, 0);
  const resolvedVocab = cues.reduce(
    (n, c) => n + c.tokens.filter((t) => t.vocab_id).length,
    0,
  );
  const resolvedCedict = cues.reduce(
    (n, c) => n + c.tokens.filter((t) => !t.vocab_id && t.cedict).length,
    0,
  );
  const unresolved = totalTokens - resolvedVocab - resolvedCedict;
  return { totalTokens, resolvedVocab, resolvedCedict, unresolved };
}

export function writeCaptions(videoId, captionsObject) {
  mkdirSync(CAPTIONS_DIR, { recursive: true });
  writeFileSync(
    join(CAPTIONS_DIR, `${videoId}.json`),
    JSON.stringify(captionsObject, null, 2) + "\n",
  );
}

export function deleteCaptions(videoId) {
  const p = join(CAPTIONS_DIR, `${videoId}.json`);
  if (existsSync(p)) unlinkSync(p);
}

export async function transcribeAndTokenize(url, opts = {}) {
  const { log = () => {} } = opts;
  const youtubeId = parseYoutubeId(url);
  if (!youtubeId) throw new Error(`Bad YouTube URL: ${url}`);
  const videoId = `yt-${youtubeId}`;

  log(`[meta] ${youtubeId}`);
  const meta = fetchMetadata(url);

  log(`[audio] downloading`);
  const audioPath = downloadAudio(url, youtubeId);

  log(`[whisper] transcribing ${meta.durationS}s`);
  const whisper = runWhisper(audioPath, youtubeId);

  log(`[tokens] jieba + vocab + cedict`);
  const cues = tokenizeSegments(whisper.data);

  // Clean up temp files
  try {
    unlinkSync(audioPath);
  } catch {
    // tolerated
  }
  try {
    unlinkSync(whisper.whisperJsonPath);
  } catch {
    // tolerated
  }

  const captions = {
    video_id: videoId,
    source: "whisper-local",
    cues,
  };

  return {
    youtubeId,
    videoId,
    titleZh: meta.titleZh,
    durationS: meta.durationS,
    channel: meta.channel,
    uploaderId: meta.uploaderId,
    captions,
    coverage: summarizeCoverage(cues),
  };
}
