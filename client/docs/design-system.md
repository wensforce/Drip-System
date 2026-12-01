# Drip System — Design System (AI Agent Reference)

> **Source of truth:** `client/src/index.css` (`@theme` tokens for Tailwind v4)  
> **Stack:** React + Vite + **Tailwind CSS v4** (`@tailwindcss/vite`)  
> **Aesthetic:** Flat neutral page · glass on cards/panels only · **Primary:** Orange (`#f97316`)

Agents **must** build UI with Tailwind utility classes that map to these tokens.  
**Do not** add hand-rolled CSS classes like `.btn`, `.text-2xl`, `.glass`, `.heading-1`.

---

## Quick rules

1. Style with Tailwind classes: `bg-primary`, `text-foreground-muted`, `rounded-xl`, `text-sm`.
2. Font sizes come from theme `--text-*` (already `clamp` + `vw`) → use `text-sm`, `text-hero`, etc.
3. Never hardcode brand/status hex in JSX or new CSS.
4. Page canvas is warm soft (`#f5f1eb`) — flat, **no** orange/color stage gradients.
5. Surfaces use `.liquid-glass` — frost blur + bright rim + soft cool shadow (glass without colorful backdrop).
6. Prefer solid `bg-primary` buttons over orange gradients / glow shadows.
7. No purple/indigo theme. No Inter/Roboto as the UI font (Outfit / Sora are set).

---

## How tokens map to Tailwind

Defined in `@theme` in `index.css`. Naming → utilities:

| Token prefix | Example token | Tailwind usage |
|--------------|---------------|----------------|
| `--color-*` | `--color-primary-600` | `bg-primary-600`, `text-primary`, `border-danger` |
| `--text-*` | `--text-lg` | `text-lg`, `text-hero` |
| `--font-*` | `--font-display` | `font-sans`, `font-display` |
| `--radius-*` | `--radius-xl` | `rounded-md`, `rounded-xl` |
| `--shadow-*` | `--shadow-glass` | `shadow-glass`, `shadow-primary` |
| `--blur-*` | `--blur-glass` | `backdrop-blur-glass`, `blur-glass` |
| `--spacing-*` | `--spacing-page` | `p-page`, `px-section-x`, `py-section-y` |

---

## Colors

### Primary (orange)

`primary-50` … `primary-900`, plus aliases:

| Class examples | Use |
|----------------|-----|
| `bg-primary` / `bg-primary-600` | CTAs |
| `hover:bg-primary-hover` | Hover |
| `bg-primary-muted` | Soft fills |
| `border-border-primary` | Orange borders |
| `text-on-primary` | Text on orange buttons |

### Secondary (slate)

`secondary-50` … `secondary-900`, `bg-secondary`, `bg-secondary-muted`, `hover:bg-secondary-hover`

### Semantic

| Intent | Fill | Soft | Border | Text |
|--------|------|------|--------|------|
| Danger | `bg-danger` | `bg-danger-muted` | `border-border-danger` | `text-danger` |
| Alert | `bg-alert` | `bg-alert-muted` | `border-border-alert` | `text-alert` |
| Success | `bg-success` | `bg-success-muted` | `border-border-success` | `text-success` |
| Info | `bg-info` | `bg-info-muted` | — | `text-info` |

### Surfaces & text

| Class | Role |
|-------|------|
| `bg-background` | Page |
| `bg-background-elevated` | Solid elevated (prefer glass) |
| `bg-background-muted` / `bg-background-sunken` | Wells |
| `text-foreground` | Body |
| `text-foreground-secondary` | Supporting |
| `text-foreground-muted` | Captions / hints |
| `text-inverse` | On dark |
| `border-border` / `border-border-strong` / `border-border-subtle` | Borders |
| `border-border-focus` | Focused controls |

---

## Typography

| Class | Role |
|-------|------|
| `font-sans` | UI (Outfit) — default on body |
| `font-display` | Headings (Sora) |
| `text-xs` … `text-5xl` | Fluid type scale |
| `text-md` | Between base and lg |
| `text-hero` | Marketing / splash only |

**Heading pattern (Tailwind, not custom CSS):**

```jsx
<h1 className="font-display text-4xl font-bold tracking-tight leading-tight">
  Title
</h1>
<h2 className="font-display text-3xl font-bold tracking-tight leading-snug">
  Section
</h2>
```

---

## Glassmorphism

### Token classes

| Class | Maps to |
|-------|---------|
| `bg-glass` / `bg-glass-strong` / `bg-glass-soft` / `bg-glass-dark` | Frost fills |
| `bg-glass-orange` | Soft orange frost |
| `border-glass` / `border-glass-border-orange` | Frost edges |
| `backdrop-blur-glass` / `backdrop-blur-glass-strong` | Blur |
| `shadow-glass` / `shadow-glass-lg` | Depth |
| `backdrop-saturate-150` | Saturation (Tailwind built-in) |

### Liquid glass

```jsx
<article className="liquid-glass rounded-[1.5rem]">…</article>
```

On a flat light canvas: translucent white + `backdrop-filter` + rim highlight + soft elevation shadow. Orange is for CTAs only — not page washes.

---

## Buttons (compose, don’t invent `.btn`)

```jsx
{/* Primary */}
<button
  className="
    inline-flex items-center justify-center gap-2
    rounded-md px-5 py-2.5 text-sm font-semibold
    bg-linear-to-br from-primary-500 to-primary-600
    text-on-primary shadow-primary
    hover:from-primary-600 hover:to-primary-700
    disabled:opacity-55 disabled:cursor-not-allowed
  "
>
  Save
</button>

{/* Danger */}
<button className="rounded-md px-5 py-2.5 text-sm font-semibold bg-danger text-inverse hover:bg-danger-hover">
  Delete
</button>

{/* Ghost */}
<button className="rounded-md px-5 py-2.5 text-sm font-semibold text-primary-700 hover:bg-primary-muted">
  Cancel
</button>
```

---

## Forms

```jsx
<label className="mb-2 block text-sm font-medium text-foreground-secondary">Name</label>
<input
  className="
    w-full rounded-md px-3.5 py-2.5 text-sm
    bg-glass-strong border border-border
    backdrop-blur-sm
    placeholder:text-foreground-muted
    hover:border-border-strong
    focus:border-border-focus focus:outline-none focus:shadow-[var(--focus-ring)]
  "
/>
<p className="mt-1 text-xs text-danger">Required</p>
```

---

## Badges / status (drip)

```jsx
<span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-alert-muted text-alert-700 border-border-alert">
  PENDING
</span>
```

| Status | Suggested classes |
|--------|-------------------|
| `PENDING` | `bg-alert-muted text-alert-700 border-border-alert` |
| `APPROVED` | `bg-success-muted text-success-600 border-border-success` |
| `DISABLED` | `bg-secondary-muted text-secondary-700 border-border` |
| `REJECTED` | `bg-danger-muted text-danger-700 border-border-danger` |

---

## Spacing & layout

| Need | Class |
|------|-------|
| Page gutter | `p-page` / `px-page` |
| Section pad | `px-section-x` `py-section-y` |
| Max width | `max-w-[var(--container-max)] mx-auto` |
| Sidebar / header | `w-sidebar` `h-header` (from `--spacing-sidebar` / `--spacing-header`) |

Default Tailwind spacing (`p-4`, `gap-6`, …) remains available.

---

## Radius, shadow, motion, z-index

- Radius: `rounded-sm` … `rounded-2xl`, `rounded-full`
- Shadows: `shadow-xs` … `shadow-lg`, `shadow-primary`, `shadow-glass`
- Transitions: use Tailwind `transition`, `duration-200`, or `duration-[var(--transition-base)]`
- Z-index: `z-[var(--z-modal)]` etc. (vars on `:root`)

---

## Do / Don’t

| Do | Don’t |
|----|-------|
| `className="bg-primary text-on-primary"` | `style={{ color: '#f97316' }}` |
| `className="text-lg"` | Custom `.text-lg { font-size: … }` in CSS |
| Compose glass with theme color/blur/shadow | New `.glass { … }` stylesheet class |
| Extend tokens in `@theme` then document here | One-off hex in components |

---

## Extending

1. Add the token under `@theme` in `index.css`.
2. Document the Tailwind class name in this file.
3. Prefer composing utilities in JSX over new CSS.

---

## File map

```
client/
  src/index.css              ← @import tailwind + @theme tokens + base
  docs/design-system.md      ← this reference
  vite.config.js             ← @tailwindcss/vite plugin
```
