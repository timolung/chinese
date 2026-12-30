// How to set up your own profile. Under "Custom URL" in the login popup. The steps
// are in the template Sheet itself.

const TEMPLATE =
  "https://docs.google.com/spreadsheets/d/16nwWRbFlkDiuLfUH8KJnMlvUxc9TZi3HDdZGjOw-3fk/edit?usp=sharing";

export function OwnProfile() {
  return (
    <section className="rounded-md border border-border bg-bg p-3 text-xs text-text-muted">
      <h3 className="text-sm font-medium text-text">Set up your own profile</h3>
      <p className="mt-1">
        Make a copy of the template Sheet and follow the instructions in it. Then paste
        your link above and log in.
      </p>
      <a
        href={TEMPLATE}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center text-accent underline"
      >
        Open template Sheet →
      </a>
      <p>
        Your progress stays in your own Sheet and on your devices. Nothing is collected unless
        you join the leaderboard, which keeps your username, totals and profile link.
      </p>
    </section>
  );
}
