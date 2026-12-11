import { useEffect, useRef, useState } from "react";

type Props = {
  reason: "first-write" | "expired";
  onSubmit: (password: string) => void;
  onCancel: () => void;
  errorMessage?: string;
};

export function PasswordModal({
  reason,
  onSubmit,
  onCancel,
  errorMessage,
}: Props) {
  const [pw, setPw] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onCancel}
    >
      <form
        className="w-full max-w-sm rounded-lg border border-neutral-800 bg-neutral-900 p-5"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (pw) onSubmit(pw);
        }}
      >
        <h2 className="text-lg font-semibold">
          {reason === "first-write"
            ? "Enter your write password"
            : "Password expired — enter again"}
        </h2>
        <p className="mt-1 text-sm text-neutral-400">
          Needed once per device to save changes to your sheet.
        </p>
        <input
          ref={inputRef}
          type="password"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="mt-4 w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2 text-base outline-none focus:border-neutral-500"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        {errorMessage ? (
          <p className="mt-2 text-sm text-red-400">{errorMessage}</p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={!pw}
            className="flex-1 rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 disabled:opacity-40"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-neutral-700 px-4 py-2 text-sm text-neutral-300"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
