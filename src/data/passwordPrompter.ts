// A module-level bridge that lets non-React code (the progress flush
// timer) request a password through the React-owned modal. WriteProvider
// registers; everything else just calls promptForPassword().

export type PromptReason = "first-write" | "expired";

type Prompter = (
  reason?: PromptReason,
  message?: string,
) => Promise<string | null>;

let current: Prompter | null = null;

export function registerPasswordPrompter(fn: Prompter | null): void {
  current = fn;
}

export async function promptForPassword(
  reason: PromptReason = "first-write",
  message?: string,
): Promise<string | null> {
  if (!current) return null;
  return current(reason, message);
}
