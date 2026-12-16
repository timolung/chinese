// Lung Family Design Tokens — JS-side re-exports (v1)
// Canonical source: timolung.github.io (copied from commit bbd0e38).
//
// CSS is the primary surface (see design-tokens.{dark,light}.css).
// This file exists for the rare JS callers that need literal hex
// strings (chart colors, canvas drawing, inline SVG fills).
//
// Does NOT export the semantic aliases (--accent, --accent-hover,
// etc.) because those are variant-dependent. Consumers that need the
// active accent value should read `getComputedStyle(root).getPropertyValue('--accent')`
// at runtime.

// Shared across both variants.
export const sage = {
  50: "#eff4ee",
  200: "#c8d4c6",
  400: "#9bb89a",
  600: "#7a9179",
  800: "#415044",
  900: "#2a3a2d",
} as const;

export const neutralDark = {
  bg: "#0f0d0a",
  surface: "#1a1714",
  surfaceRaised: "#231f1b",
  border: "#3a332c",
  borderHover: "#5a4f42",
  text: "#f2ede4",
  textMuted: "#b5ac9e",
  textDim: "#7a7267",
} as const;

export const neutralLight = {
  bg: "#f5f1ea",
  surface: "#ffffff",
  surfaceRaised: "#faf7f2",
  border: "#e3dcd2",
  borderHover: "#c9bfb2",
  text: "#1a1714",
  textMuted: "#5a4f42",
  textDim: "#8a7f72",
} as const;

export const status = {
  warnDark: "#b38089",
  warnLight: "#9a6672",
  infoDark: "#8fa3bd",
  infoLight: "#607a99",
  highlightDark: "#c2a678",
  highlightLight: "#a08758",
} as const;

export const fonts = {
  sans:
    '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  display:
    '"Fraunces", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
} as const;

export const motion = {
  durationFast: "150ms",
  durationBase: "200ms",
  durationSlow: "500ms",
  easeOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  easeInOut: "cubic-bezier(0.65, 0, 0.35, 1)",
} as const;

export const radius = {
  sm: "0.375rem",
  md: "0.625rem",
  lg: "1rem",
} as const;

export const shadow = {
  smDark: "0 1px 2px 0 rgba(15, 13, 10, 0.4)",
  mdDark: "0 4px 12px -2px rgba(15, 13, 10, 0.5)",
  lgDark: "0 12px 32px -8px rgba(15, 13, 10, 0.6)",
  smLight: "0 1px 2px 0 rgba(26, 23, 20, 0.08)",
  mdLight: "0 4px 12px -2px rgba(26, 23, 20, 0.12)",
  lgLight: "0 12px 32px -8px rgba(26, 23, 20, 0.16)",
} as const;
