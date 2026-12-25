import type { Place } from "./storyPlaces.ts";

export function PlaceChip({ place }: { place: Place | undefined }) {
  if (!place) return null;
  return (
    <span className="rounded-sm border border-accent-border px-1.5 py-0.5 tabular-nums text-accent">
      Part {place.part + 1}
      {place.of ? ` of ${place.of}` : ""}
    </span>
  );
}
