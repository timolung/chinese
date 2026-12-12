// Wires the write-password modal into the app via React context so any
// component can call `useWrite()` to perform a password-gated write.
// Also exposes the prompt to non-React code (the progress flush timer)
// through the passwordPrompter bridge.

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { PasswordModal } from "../ui/PasswordModal.tsx";
import { useWritePassword } from "./useWritePassword.ts";
import { registerPasswordPrompter } from "./passwordPrompter.ts";
import { setCachedPassword } from "./sync.ts";

type WriteCtx = ReturnType<typeof useWritePassword>["withPassword"];

const Ctx = createContext<WriteCtx | null>(null);

export function WriteProvider({ children }: { children: ReactNode }) {
  const {
    prompt,
    error,
    onSubmit,
    onCancel,
    withPassword,
    promptPassword,
  } = useWritePassword();

  useEffect(() => {
    registerPasswordPrompter(async (reason, message) => {
      const pw = await promptPassword(reason ?? "first-write", message);
      if (pw) setCachedPassword(pw);
      return pw;
    });
    return () => registerPasswordPrompter(null);
  }, [promptPassword]);

  return (
    <Ctx.Provider value={withPassword}>
      {children}
      {prompt ? (
        <PasswordModal
          reason={prompt.reason}
          onSubmit={onSubmit}
          onCancel={onCancel}
          errorMessage={error}
        />
      ) : null}
    </Ctx.Provider>
  );
}

export function useWrite(): WriteCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWrite must be used inside WriteProvider");
  return ctx;
}
