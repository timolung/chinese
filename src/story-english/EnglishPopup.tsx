// Bottom sheet with a paragraph and its English. Tap anywhere to close.

type Props = { chinese: string; english: string; onClose: () => void };

export function EnglishPopup({ chinese, english, onClose }: Props) {
  return (
    <>
      <div onClick={onClose} className="dim fixed inset-0 z-40 bg-black/40" />
      <div className="rise pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 sm:bottom-4">
        <div
          role="dialog"
          aria-label="English"
          onClick={onClose}
          className="pointer-events-auto max-h-[70dvh] w-full max-w-md cursor-pointer space-y-3 overflow-y-auto rounded-lg border border-border bg-surface/95 p-4 shadow-md backdrop-blur"
        >
          <p className="zh whitespace-pre-line text-xl leading-relaxed text-text">{chinese}</p>
          <p className="text-base leading-relaxed text-text-muted">{english}</p>
        </div>
      </div>
    </>
  );
}
