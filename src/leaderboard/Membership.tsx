// Your username on the leaderboard, in the "Logged in as" box on Profile. It is
// the one you log in with until you pick another. Someone without one (Custom
// URL) joins with the leaderboard's password, under the username they already have.

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useOwnUsername } from "../data/ownUsername.ts";
import { useSyncStatus } from "../data/useProgress.ts";
import type { RefusedCode } from "./api.ts";
import { takeName, type JoinResult } from "./join.ts";
import { NAME_RULE } from "./name.ts";
import { PasswordDialog } from "./PasswordDialog.tsx";
import { useNotice } from "./publish.ts";
import { useUsername, type Stats } from "./publicProfile.ts";
import { UsernameDialog } from "./UsernameDialog.tsx";

const REFUSED: Record<Exclude<RefusedCode, "name_taken">, string> = {
  full: "The leaderboard is full.",
  old_backend:
    "Your backend needs updating first: the latest Code.gs, deployed as a new version, and a data column in the progress tab.",
  bad_url: "Only Google Apps Script backends can be on the leaderboard.",
  bad_profile: "The leaderboard couldn't read your profile.",
  wrong_password: "You need the leaderboard's password to join.",
};

const isLocked = (result: JoinResult | null) =>
  result?.result === "refused" && result.code === "wrong_password";

function explain(result: JoinResult | null): string | null {
  switch (result?.result) {
    case "refused":
      return result.code === "name_taken"
        ? `Someone else is “${result.name}” on the leaderboard.`
        : REFUSED[result.code];
    case "done":
      return result.hidden ? "The leaderboard's owner has hidden you from it." : null;
    case "not_allowed":
      return NAME_RULE;
    case "cant_check":
      return "The leaderboard can't be reached right now. Try again later.";
    default:
      return null;
  }
}

const BUTTON =
  "rounded-md border border-border px-4 py-2 text-sm text-text hover:border-accent-border hover:text-accent";
const PUBLIC = <p className="text-xs text-text-muted">Anyone can see your username and totals.</p>;

export function Membership({
  stats,
  loginName,
  isFixed,
}: {
  stats: Stats;
  loginName: string; // "" = none
  isFixed: boolean; // can't take another name
}) {
  const saved = useUsername();
  const loaded = useSyncStatus().lastReconcileAt > 0;
  const notice = useNotice(); // from publishing in the background
  const [isAsking, setIsAsking] = useState(false); // for the password
  const [isEditing, setIsEditing] = useState(false);
  const [typed, setTyped] = useState<string | null>(null); // null = not touched
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<JoinResult | null>(null);
  const [isRenaming, setIsRenaming] = useState(false); // while not on the leaderboard
  const own = useOwnUsername();
  const name = typed ?? saved?.name ?? (loginName || own);

  const close = () => {
    setIsEditing(false);
    setTyped(null);
    setResult(null);
  };
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy || !loaded) return;
    setBusy(true);
    setResult(null);
    const answer = await takeName(name, stats);
    setBusy(false);
    if (["refused", "not_allowed", "cant_check"].includes(answer.result)) {
      setTyped(name);
      setResult(answer);
      setIsEditing(!isLocked(answer));
    } else close();
  };
  // Enter picks a word in a Chinese input method. Safari reports only the 229.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
  };

  if (busy) return <p className="text-sm text-text-dim">Saving…</p>;
  // Until progress has loaded, they may have a name from another device.
  if (!saved && !loaded) return null;

  const shown = result ?? (isEditing ? null : notice);
  const message = explain(shown);
  const takenName = shown?.result === "refused" && shown.code === "name_taken" ? shown.name : null;
  const isLost = takenName !== null && (!saved || saved.name === takenName);
  const isOpen = !isFixed && (isEditing || isLost);
  const status = message ? (
    <p role="status" className="text-xs text-highlight">
      {message}
      {takenName && isOpen ? " Please choose another username." : ""}
    </p>
  ) : null;

  if (isOpen)
    return (
      <form onSubmit={submit} className="space-y-2">
        {status}
        <input
          aria-label="Your username on the leaderboard"
          placeholder="Username"
          value={name}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={onKeyDown}
          autoFocus={isEditing}
          autoComplete="off"
          spellCheck={false}
          className="block w-full max-w-xs rounded-md border border-border bg-bg px-3 py-2 text-base text-text outline-none focus:border-accent-border"
        />
        <div className="flex items-baseline gap-3">
          <button type="submit" className={BUTTON}>
            {saved ? "Save username" : "Join the leaderboard"}
          </button>
          {isEditing && !isLost ? (
            <button type="button" onClick={close} className="text-xs text-text-muted underline hover:text-accent">
              Cancel
            </button>
          ) : null}
        </div>
        {PUBLIC}
      </form>
    );

  if (isLocked(shown) || (!saved && !loginName))
    return (
      <div className="space-y-2">
        {status}
        <div className="flex flex-wrap items-center gap-x-3">
          <button type="button" onClick={() => setIsAsking(true)} className={BUTTON}>
            Join the leaderboard
          </button>
          {own && !saved && !loginName ? (
            <button
              type="button"
              onClick={() => setIsRenaming(true)}
              className="min-h-11 text-xs text-text-muted underline hover:text-accent"
            >
              Change username
            </button>
          ) : null}
        </div>
        {PUBLIC}
        {isRenaming ? <UsernameDialog now={own} onClose={() => setIsRenaming(false)} /> : null}
        {isAsking ? (
          <PasswordDialog
            onClose={() => setIsAsking(false)}
            onOk={() => {
              setIsAsking(false);
              setResult(null);
              if (name) void submit();
              else setIsEditing(true);
            }}
          />
        ) : null}
      </div>
    );

  // With another name refused, they still have this one.
  const hasName = saved && (!message || (takenName && !isLost));
  return (
    <div className="space-y-1">
      {status}
      <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-text-muted">
        {hasName && !saved.joining ? (
          <p>
            You're on the leaderboard as <span className="text-text">{saved.name}</span>.
          </p>
        ) : hasName && saved.was ? (
          <p>Your username isn't changed to “{saved.name}” yet. The app will keep trying.</p>
        ) : !message ? (
          <p>You aren't on the leaderboard yet. The app will keep trying.</p>
        ) : null}
        {saved && !isFixed ? (
          <button
            type="button"
            disabled={!loaded}
            onClick={() => setIsEditing(true)}
            className="underline hover:text-accent disabled:opacity-40"
          >
            Change username
          </button>
        ) : null}
      </div>
    </div>
  );
}
