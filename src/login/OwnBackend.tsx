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
      <p className="mt-1 text-xs text-text-muted">
        Copy the template Sheet, deploy it as a Web App from the Apps Script
        editor (Extensions → Apps Script → Deploy → New deployment →
        Execute as "Me", access "Anyone"), set the <code className={CODE}>WRITE_PWD_HASH</code>{" "}
        script property, then paste its <code className={CODE}>/exec</code> URL above.
      </p>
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
