// How to set up your own backend. Under "Custom URL" in the login popup.

const GUIDE = "https://github.com/timolung/chinese/blob/main/scripts/apps-script/SETUP.md";
const TEMPLATE =
  "https://docs.google.com/spreadsheets/d/16nwWRbFlkDiuLfUH8KJnMlvUxc9TZi3HDdZGjOw-3fk/edit?usp=sharing";
const CODE = "rounded-sm bg-surface-raised px-1 py-0.5 text-[11px] text-text";
const LINK = "inline-flex min-h-11 items-center text-xs text-accent underline";

export function OwnBackend() {
  return (
    <section className="rounded-md border border-border bg-bg p-3">
      <h3 className="text-sm font-medium text-text">Set up your own backend</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs text-text-muted">
        <li>Copy the template Sheet to your Google Drive.</li>
        <li>
          In your copy, open Extensions → Apps Script. Paste in the code from the tab
          "script instructions" and save. Double-click the cell first, and copy the text in it.
        </li>
        <li>
          In Project Settings, add the script property <code className={CODE}>WRITE_PWD_HASH</code>:
          the SHA-256 hash of a password you choose. The tab has a command that makes it.
        </li>
        <li>
          Deploy → New deployment → Web app. Execute as "Me", access "Anyone". Allow it when
          Google asks.
        </li>
        <li>
          Paste the URL it gives you, ending in <code className={CODE}>/exec</code>, above, and log
          in with your password.
        </li>
      </ol>
      <div className="flex flex-wrap gap-x-5">
        <a href={TEMPLATE} target="_blank" rel="noreferrer" className={LINK}>
          Open template Sheet →
        </a>
        <a href={GUIDE} target="_blank" rel="noreferrer" className={LINK}>
          All steps →
        </a>
      </div>
      <p className="text-xs text-text-muted">
        Your progress is saved in your own Sheet and on this device. This app
        collects nothing unless you choose to join the leaderboard. That keeps
        your name, your totals and your backend's URL, only to run the leaderboard.
      </p>
    </section>
  );
}
