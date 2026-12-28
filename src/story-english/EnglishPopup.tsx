import { BottomSheet } from "../ui/BottomSheet.tsx";

type Props = { chinese: string; english: string; onClose: () => void };

export function EnglishPopup({ chinese, english, onClose }: Props) {
  return (
    <BottomSheet label="English" onClose={onClose} raised>
      <div className="space-y-3">
        <p className="zh whitespace-pre-line text-xl leading-relaxed text-text">{chinese}</p>
        <p className="text-base leading-relaxed text-text-muted">{english}</p>
      </div>
    </BottomSheet>
  );
}
