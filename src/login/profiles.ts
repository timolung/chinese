// Named login profiles → backend (Apps Script) URLs. These URLs are
// not secret: every call is password-gated. Add a profile here.

import type { ProfileId } from "../data/auth.ts";

export type Profile = {
  id: Exclude<ProfileId, "custom">;
  label: string;
  url: string;
  // Shown under the password field, e.g. a public demo password.
  hint?: string;
};

export const PROFILES: Profile[] = [
  {
    id: "timo",
    label: "Timo",
    url: "https://script.google.com/macros/s/AKfycbwxcVLu9WUfa188sy7zRaVOiIE_rGIeVOhMr66S6YxIytoxVK4klEsGcP2f6JXrIB3aQQ/exec",
  },
  {
    id: "shay",
    label: "Shay",
    url: "https://script.google.com/macros/s/AKfycbzscCkkJqNlR6nfANPNBKOy9bCkapN4YnuTOYpgfS7Sy3yGQTmOdMiOYNGnEUu--Szh/exec",
  },
  {
    id: "demo",
    label: "Demo",
    url: "https://script.google.com/macros/s/AKfycbyjguzc6zhO7wskCzWEQ_IThTa-1zq6DpM-KehuNmOzI3dqdOSmAZaane4XdlWh5GlW2A/exec",
    hint: "Demo password: demo",
  },
];

// The name someone logs in with, "" for a custom URL.
export const loginName = (id: ProfileId) => (id === "custom" ? "" : profileLabel(id));

export function profileLabel(id: ProfileId): string {
  return PROFILES.find((p) => p.id === id)?.label ?? "Custom";
}
