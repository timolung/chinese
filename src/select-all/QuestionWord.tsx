// The word a check asks about. Once checked it opens its card, which has the
// answer, and gets the dotted underline of a word that can be tapped.

export function QuestionWord({
  children,
  onOpen,
}: {
  children: string;
  onOpen?: () => void; // missing until checked
}) {
  return (
    // The padding makes it easier to tap without moving the line.
    <button
      type="button"
      data-tap="tint"
      disabled={!onOpen}
      onClick={onOpen}
      className={
        "zh -mx-2 -my-1.5 whitespace-nowrap rounded-sm px-2 py-1.5 " +
        (onOpen ? "underline decoration-accent decoration-dotted decoration-2 underline-offset-[6px]" : "")
      }
    >
      {children}
    </button>
  );
}
