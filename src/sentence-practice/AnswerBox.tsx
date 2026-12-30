// Where a translation is typed, with Check and, where offered, Skip.
//
// The browser owns the text: no `value` here. With one, a redraw while a letter
// is being typed (the glosses finish loading) put the old text back and lost it.

type Props = {
  lang: "zh-CN" | "en";
  text: string; // what onChange last gave; starts empty
  onChange: (text: string) => void;
  checked: boolean; // locks the answer
  onCheck: () => void;
  onSkip?: () => void;
};

export function AnswerBox({ lang, text, onChange, checked, onCheck, onSkip }: Props) {
  const chinese = lang === "zh-CN";
  return (
    <>
      <textarea
        lang={lang}
        onChange={(e) => onChange(e.target.value)}
        disabled={checked}
        rows={2}
        placeholder={chinese ? "Type in Chinese…" : "Type in English…"}
        className={
          "w-full rounded-lg border border-border bg-surface p-3 text-text outline-none focus:border-accent-border " +
          (chinese ? "zh text-2xl" : "text-xl")
        }
      />
      {!checked ? (
        <div className="flex gap-2">
          {onSkip ? (
            <button
              onClick={onSkip}
              className="flex-1 rounded-md border border-border bg-surface py-2.5 text-sm font-medium text-text transition-colors hover:border-accent-border hover:text-accent"
            >
              Skip
            </button>
          ) : null}
          <button
            onClick={onCheck}
            disabled={!text.trim()}
            className="flex-1 rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            Check
          </button>
        </div>
      ) : null}
    </>
  );
}
