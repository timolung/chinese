# Lung Family Design Tokens

**Canonical home:** `timolung.github.io` (this file lives in that repo's `src/`).
**Spec:** `openspec/specs/design-tokens/spec.md`.

## What's in this folder

- `design-tokens.dark.css` — warm charcoal + sage, for dark sites
- `design-tokens.light.css` — warm cream + sage, for light sites
- `design-tokens.ts` — raw values for JS-side callers

Both CSS files declare the **same token names** — a consumer site imports exactly one. There is no runtime toggle.

> **In the chinese app:** it has a dark and light switch and a third color, clay, which
> takes the place of the sand `--highlight`. Both are in `src/theme/colors.css`, on top of the
> dark tokens; these shared files stay an exact copy. See `ARCHITECTURE.md`.

## Variants and scope

| Site | Variant |
|---|---|
| `timolung.github.io` (this site) | light |
| `chinese` | dark |
| `cdramas` (future) | dark |
| Photography site (future) | dark or light — pick per gallery |
| `shayandtimo` (wedding) | **out of scope** — don't apply |
| `baby-calendar` | **out of scope** — don't apply |

If you're building a new in-scope site, copy both token files + this README into its `src/` and import the variant you want. Add a provenance comment at the top of each copied file naming the source commit so future-you knows when it drifted.

## How to use the tokens

### CSS (preferred)

```css
/* src/index.css — in a consumer site */
@import "tailwindcss";
@import "./design-tokens.dark.css"; /* or .light.css */

@theme {
  --color-bg: var(--bg);
  --color-accent: var(--accent);
  --font-display: var(--font-display);
  /* ...etc */
}
```

Then in components: `bg-bg`, `text-accent`, `font-display`, `rounded-lg`.

Arbitrary values also work: `bg-[var(--sage-400)]`.

### TypeScript (rare)

```ts
import { sage, neutralDark, motion } from "./design-tokens";

chart.setColor(sage[400]);
el.style.transitionDuration = motion.durationBase;
```

## Semantic usage rules

**`--accent` and its aliases**: the primary signal color. Use freely on interactive surfaces (hover borders, link colors, focus rings, active states).

**`--warn`, `--info`, `--highlight`**: *semantic only*. Don't use them as decoration.

- `--warn` (dusty rose) — error states, destructive confirmations, validation failures. Nothing else.
- `--info` (slate blue) — informational marks ("new", "beta", "coming soon"). Not for links.
- `--highlight` (warm sand) — rare emphasis, usually "today" markers or "live now" dots. Reserve for a maximum of one spot per surface.

If you find yourself reaching for `--info` as a card background, stop. The system wants quiet; the sage does the signaling.

## Motion conventions

**Cards + large tap targets**: translate up 2px on hover, border shifts to `--accent-border` or `--border-hover`, `--shadow-md` fades in over `--duration-base`.

**Links + text buttons**: color shifts to `--accent` on hover. `--duration-fast` or `--duration-base`.

**Images inside cards**: scale 1.03 over `--duration-slow` for a slow zoom feel.

**Active state**: translate 0, scale 0.99. No transition — let the press snap.

**Focus**: `:focus-visible` with 2px solid `--accent` outline, 2px offset. Never `:focus` (mouse clicks shouldn't leave a ring).

## Distribution (copy-first, extract later)

For v1, each consumer site holds its own copy of these files. When tokens change here, the maintainer manually copies the updated files into each consumer repo.

Once three or more sites feel the drift pain, we extract to a shared package (`@lung/design-tokens`) or a git submodule. Not yet.

## Fonts

Loaded from Google Fonts in the consumer site's `index.html`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,100..900,0..100;1,9..144,100..900,0..100&family=Inter:wght@100..900&display=swap"
  rel="stylesheet"
/>
```

Variable fonts, `font-display: swap`. Fallback stack keeps the site readable before fonts arrive.
