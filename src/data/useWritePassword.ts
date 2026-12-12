import { useCallback, useState } from "react";
import {
  clearCachedPassword,
  getCachedPassword,
  setCachedPassword,
  WriteLockedOutError,
  WriteUnauthorizedError,
} from "./sync.ts";

type Prompt = {
  reason: "first-write" | "expired";
  resolve: (pw: string | null) => void;
};

export function useWritePassword() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);

  const promptPassword = useCallback(
    (reason: Prompt["reason"]): Promise<string | null> =>
      new Promise((resolve) => {
        setError(undefined);
        setPrompt({ reason, resolve });
      }),
    [],
  );

  const resolvePrompt = useCallback(
    (pw: string | null) => {
      prompt?.resolve(pw);
      setPrompt(null);
    },
    [prompt],
  );

  // Wrap a write; prompts for password if needed, retries once on 401.
  const withPassword = useCallback(
    async <T>(write: (password: string) => Promise<T>): Promise<T | null> => {
      let password = getCachedPassword();
      if (!password) {
        password = await promptPassword("first-write");
        if (!password) return null;
      }
      try {
        const result = await write(password);
        setCachedPassword(password);
        return result;
      } catch (err) {
        if (err instanceof WriteUnauthorizedError) {
          clearCachedPassword();
          setError("That password didn't match.");
          const retry = await promptPassword("expired");
          if (!retry) return null;
          const result = await write(retry);
          setCachedPassword(retry);
          return result;
        }
        if (err instanceof WriteLockedOutError) {
          setError("Too many bad attempts. Try again in 15 minutes.");
          throw err;
        }
        throw err;
      }
    },
    [promptPassword],
  );

  return {
    prompt,
    error,
    onSubmit: (pw: string) => resolvePrompt(pw),
    onCancel: () => resolvePrompt(null),
    withPassword,
    promptPassword,
  };
}
