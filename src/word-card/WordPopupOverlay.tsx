// Optional word definition sheet.

import { WordPopup, type WordPopupToken } from "./WordPopup.tsx";

export function WordPopupOverlay({
  token,
  onClose,
}: {
  token: WordPopupToken | null;
  onClose: () => void;
}) {
  return token ? <WordPopup token={token} onClose={onClose} /> : null;
}
