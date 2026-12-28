// Profile: who this browser is logged in as (log out / switch),
// progress history (streaks, totals, charts), backend setup notes,
// sentence/audio attribution (CC-BY-SA requires it).

import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../data/auth.ts";
import { leaveAccount } from "../login/leaveAccount.ts";
import { LoginModal } from "../login/LoginModal.tsx";
import { loginName, profileLabel } from "../login/profiles.ts";
import { useProgress } from "../data/useProgress.ts";
import { presetReadStories } from "../stories/storyFilters.ts";
import { Membership } from "../leaderboard/Membership.tsx";
import { KnownGrowthSparkline } from "../stories/KnownGrowthSparkline.tsx";
import { ProgressStats } from "../profile/ProgressStats.tsx";
import { ActivityChart } from "../profile/ActivityChart.tsx";
import { BackendUrl } from "../profile/BackendUrl.tsx";
import { useProfileTotals } from "./useProfileTotals.ts";

const BACKEND_TEMPLATE_URL =
  "https://docs.google.com/spreadsheets/d/16nwWRbFlkDiuLfUH8KJnMlvUxc9TZi3HDdZGjOw-3fk/edit?usp=sharing";

const BUTTON =
  "min-h-11 rounded-md border border-border px-4 py-2 text-sm text-text hover:border-accent-border hover:text-accent disabled:opacity-40";

export function Profile() {
  const auth = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const switchOnArrival = state?.switchProfile === true;
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState(false);
  const stopSwitching = useCallback(() => setSwitching(false), []);
  const { data: progress } = useProgress();
  const { totals, records, activity, stats } = useProfileTotals();

  useEffect(() => {
    if (!switchOnArrival) return;
    setSwitching(true);
    navigate("/profile", { replace: true });
  }, [navigate, switchOnArrival]);

  async function handleLogout() {
    setBusy(true);
    await leaveAccount();
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Profile
        </h1>
      </div>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide text-text-dim">Logged in as</p>
          <p className="font-display text-xl text-text">
            {auth ? profileLabel(auth.profile) : "—"}
          </p>
          {auth ? <BackendUrl url={auth.url} /> : null}
        </div>
        {auth ? (
          <Membership
            key={auth.url}
            stats={stats}
            loginName={loginName(auth.profile)}
            isFixed={auth.profile === "demo"} // anyone can log in as that
          />
        ) : null}
        <Link to="/leaderboard" className="block text-sm text-accent underline">
          Leaderboard →
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSwitching(true)}
            disabled={busy}
            aria-haspopup="dialog"
            className={BUTTON}
          >
            Switch profile
          </button>
          <button type="button" onClick={handleLogout} disabled={busy} className={BUTTON}>
            {busy ? "Syncing…" : "Log out"}
          </button>
        </div>
        {switching ? <LoginModal previous={auth} onClose={stopSwitching} /> : null}
      </section>

      <ProgressStats
        totals={totals}
        records={records}
        current={activity.current}
        longest={activity.longest}
        onOpenStories={presetReadStories}
      />

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-text-muted">Activity</h2>
        <ActivityChart days={activity.days} today={activity.today} />
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-text-muted">Growth over time</h2>
        <KnownGrowthSparkline progress={progress} />
      </section>


      <section className="space-y-2 rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-text">Set up your own backend</h2>
        <p className="text-xs text-text-muted">
          Copy the template Sheet, deploy it as a Web App from the Apps Script
          editor (Extensions → Apps Script → Deploy → New deployment →
          Execute as "Me", access "Anyone"), set the{" "}
          <code className="rounded-sm bg-surface-raised px-1 py-0.5 text-[11px] text-text">
            WRITE_PWD_HASH
          </code>{" "}
          script property, then switch profile to{" "}
          <em>Custom URL</em> using the
          <code className="mx-1 rounded-sm bg-surface-raised px-1 py-0.5 text-[11px] text-text">
            /exec
          </code>
          URL.
        </p>
        <a
          href={BACKEND_TEMPLATE_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-xs text-accent underline"
        >
          Open template Sheet →
        </a>
      </section>

      <p className="text-xs text-text-dim">
        Example sentences and audio from{" "}
        <a
          href="https://github.com/no7z/hsk-sentences-audio"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          no7z/hsk-sentences-audio
        </a>{" "}
        (CC-BY-SA 4.0), and sentences from{" "}
        <a
          href="https://tatoeba.org"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Tatoeba
        </a>{" "}
        (CC-BY 2.0 FR) and{" "}
        <a
          href="https://en.wiktionary.org"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Wiktionary
        </a>{" "}
        (CC-BY-SA 4.0).
      </p>
    </div>
  );
}
