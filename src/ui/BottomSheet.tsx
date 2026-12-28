import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function BottomSheet({
  label,
  onClose,
  raised = false,
  dismissOnContentTap = false,
  children,
}: {
  label: string;
  onClose?: () => void;
  raised?: boolean;
  dismissOnContentTap?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        e.stopPropagation();
        const target = e.target;
        if (target === e.currentTarget) {
          onClose?.();
        } else if (
          dismissOnContentTap &&
          target instanceof Element &&
          !target.closest("button, a[href], input, select, textarea, label, summary, [contenteditable], [tabindex], [role='button'], [role='link']")
        ) {
          onClose?.();
        }
      }}
      className={`bottom-sheet rise fixed inset-x-3 top-auto mx-auto mt-0 mb-0 max-h-[70dvh] w-auto max-w-md overflow-y-auto overscroll-contain rounded-lg border border-border bg-surface p-4 text-text shadow-xl backdrop:bg-black/45 ${raised ? "bottom-[max(10dvh,calc(1.5rem+env(safe-area-inset-bottom)))]" : "bottom-[calc(1.5rem+env(safe-area-inset-bottom))]"}`}
    >
      {onClose ? (
        <button
          type="button"
          aria-label={`Close ${label.toLowerCase()}`}
          onClick={onClose}
          className="float-right -mt-2 -mr-2 mb-2 ml-2 grid size-11 place-items-center rounded-md border border-border text-xl text-text-muted hover:text-text"
        >
          <span aria-hidden="true">×</span>
        </button>
      ) : null}
      {children}
    </dialog>,
    document.body,
  );
}
