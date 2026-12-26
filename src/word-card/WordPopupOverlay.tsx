// WordPopup over a dimmed page; tap anywhere to close. Nothing when token is
// null.

import { WordPopup, type WordPopupToken } from "./WordPopup.tsx";

export function WordPopupOverlay({
  token,
  onClose,
}: {
  token: WordPopupToken | null;
  onClose: () => void;
}) {
  if (!token) return null;
  return (
    <>
      <div onClick={onClose} className="dim fixed inset-0 z-40 bg-black/40" />
      <WordPopup token={token} onClose={onClose} />
    </>
  );
}
