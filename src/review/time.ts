// Scheduling clocks for the review-queue display.
//
// "End of local day" is the last instant of the current calendar day
// in the browser's local timezone. Used by the Home and Review
// screens so cards scheduled for later today show in "Due today."
// DST days have 23 or 25 hours; setHours(23, 59, …) still lands on
// the final minute of the local day in both cases.

export function endOfLocalDay(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d;
}
