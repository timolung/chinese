// Profile: who this browser is logged in as (log out / switch),
// progress history (streaks, totals, charts), backend setup notes,
// sentence/audio attribution (CC-BY-SA requires it).

import { useState } from "react";
import { logout, useAuth } from "../data/auth.ts";
import { flushProgressNow, resetProgressCache } from "../data/useProgress.ts";
import { profileLabel } from "../login/profiles.ts";
import { useProgress } from "../data/useProgress.ts";
import { useActivity } from "../data/activity.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import { presetReadStories } from "../stories/storyFilters.ts";
import { useLessons } from "../lesson/lessons.ts";
import { KnownGrowthSparkline } from "../stories/KnownGrowthSparkline.tsx";
import { ProgressStats } from "../profile/ProgressStats.tsx";
import { ActivityChart } from "../profile/ActivityChart.tsx";
import { useWordTotals } from "../profile/useWordTotals.ts";

const BACKEND_TEMPLATE_URL =
  "https://docs.google.com/spreadsheets/d/16nwWRbFlkDiuLfUH8KJnMlvUxc9TZi3HDdZGjOw-3fk/edit?usp=sharing";

export function Profile() {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const { data: progress } = useProgress();
  const activity = useActivity();
  const words = useWordTotals();
  const { read: storiesRead } = useStoriesRead();
  const lessons = useLessons().filter((l) => l.completed);
  const awarded = (award: "perfect" | "great") =>
    lessons.filter((l) => l.results?.award === award).length;
  let sentences = 0;
  for (const d of activity.days.values()) sentences += d.sentences;

  async function handleLogout() {
    setBusy(true);
    try {
      // Land outstanding writes at the current backend before switching.
      await flushProgressNow();
    } catch {
      /* best effort */
    }
    resetProgressCache();
    logout();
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
          <p className="break-all text-xs text-text-muted">{auth?.url}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={busy}
          className="rounded-md border border-border px-4 py-2 text-sm text-text hover:border-accent-border hover:text-accent disabled:opacity-40"
        >
          {busy ? "Syncing…" : "Switch profile / Log out"}
        </button>
      </section>

      <ProgressStats
        totals={{
          ...words,
          sentences,
          lessons: lessons.length,
          perfect: awarded("perfect"),
          great: awarded("great"),
          stories: storiesRead.size,
        }}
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
          script property, then log out and log in with{" "}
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
        (CC-BY-SA 4.0).
      </p>
    </div>
  );
}
