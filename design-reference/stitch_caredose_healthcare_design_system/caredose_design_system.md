---
name: "CareDose — Warm Clinical Clarity"
description: "A calm, high-legibility healthcare SaaS design system built on warm alabaster surfaces, deep botanical teal, and human-centered typography for patients, families, caregivers, and administrators."
---

## Overview

CareDose is a healthcare and medication-care SaaS platform serving four distinct groups: Organization Administrators, Nurses and Caregivers, Patients and Elderly Family Members, and Platform Super Administrators. The design language rejects cold, sterile hospital blues and cluttered clinical tables in favor of **Warm Clinical Clarity**—a calm, trustworthy, modern aesthetic that pairs warm, glare-free alabaster surfaces with deep botanical teal and earthy terracotta accents.

For Patients and Elderly Family Members, this translates into generous tap targets, high-contrast type, unambiguous status indicators (never relying on color alone), and progressive disclosure that keeps daily medication schedules calm and reassuring. Across caregiver, admin, and platform views, the same tokens scale seamlessly from focused mobile workflows to structured desktop workspaces.

## Colors

The palette anchors on **Botanical Teal** (`#00433D` / `#0F5C54`) for primary trust and clinical authority, **Warm Sage** (`#48645E`) for supporting structure, and **Terracotta** (`#6B2300` / `#B85A32`) for warm human emphasis. Surfaces use warm alabaster (`#F9FAF6`) rather than harsh pure white to reduce glare and eye strain. Semantic status colors (`success`, `warning`, `error`) are reserved strictly for medication and care states, always paired with an icon and text label.

```yaml
colors:
  light:
    primary: "#00433D"
    on-primary: "#FFFFFF"
    primary-container: "#0F5C54"
    on-primary-container: "#8FD2C7"
    secondary: "#48645E"
    on-secondary: "#FFFFFF"
    secondary-container: "#CAE9E1"
    on-secondary-container: "#4E6A64"
    tertiary: "#6B2300"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#8B3812"
    on-tertiary-container: "#FFB396"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F9FAF6"
    on-background: "#1A1C1A"
    surface: "#F9FAF6"
    surface-dim: "#D9DAD7"
    surface-bright: "#F9FAF6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F4F0"
    surface-container: "#EDEEEA"
    surface-container-high: "#E8E8E5"
    surface-container-highest: "#E2E3DF"
    on-surface: "#1A1C1A"
    surface-variant: "#DBE5E2"
    on-surface-variant: "#3F4947"
    outline: "#6F7977"
    outline-variant: "#BEC9C6"
    inverse-surface: "#2F312F"
    inverse-on-surface: "#F0F1ED"
    inverse-primary: "#90D3C8"
    success: "#006D3E"
    on-success: "#FFFFFF"
    success-container: "#97F7B7"
    on-success-container: "#00210F"
    warning: "#8D4F00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC0"
    on-warning-container: "#2D1600"
  dark:
    primary: "#90D3C8"
    on-primary: "#003732"
    primary-container: "#0F5C54"
    on-primary-container: "#8FD2C7"
    secondary: "#AFCDC5"
    on-secondary: "#1A3530"
    secondary-container: "#304C46"
    on-secondary-container: "#9DBBB4"
    tertiary: "#FFB599"
    on-tertiary: "#5A1C00"
    tertiary-container: "#8B3812"
    on-tertiary-container: "#FFB396"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111412"
    on-background: "#E2E3DF"
    surface: "#111412"
    surface-dim: "#111412"
    surface-bright: "#373A37"
    surface-container-lowest: "#0C0F0D"
    surface-container-low: "#1A1C1A"
    surface-container: "#1E201E"
    surface-container-high: "#282B28"
    surface-container-highest: "#333533"
    on-surface: "#E2E3DF"
    surface-variant: "#3F4947"
    on-surface-variant: "#BEC9C6"
    outline: "#899390"
    outline-variant: "#3F4947"
    inverse-surface: "#E2E3DF"
    inverse-on-surface: "#2F312F"
    inverse-primary: "#226960"
    success: "#7BDA9D"
    on-success: "#00391D"
    success-container: "#00522D"
    on-success-container: "#97F7B7"
    warning: "#FFB875"
    on-warning: "#4B2800"
    warning-container: "#6B3B00"
    on-warning-container: "#FFDCC0"
```

## Typography

CareDose pairs **Instrument Sans** for crisp, approachable headings with **Alata** for open, high-legibility body copy and **Source Code Pro** for medication dosages, timestamps, and verification codes. All body levels maintain generous line heights (~1.45–1.5) and survive 200% zoom without clipping. Levels above `32px` include `-mobile` counterparts.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Sans"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Alata"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Alata"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Alata"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.15px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **Fluid Grid** on mobile (`390px` viewport, `16px`–`20px` page margins, single-column stacked cards) and a **12-Column Responsive Grid** on tablet (`768px`) and desktop (`1280px` max-width `1360px`) with `24px` gutters. A strict `4px` / `8px` base scale governs all spacing so touch targets comfortably exceed `48px` on patient and caregiver mobile screens.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

CareDose uses **Tonal Layers** paired with **Low-Contrast Outlines** rather than heavy drop shadows. The page ground sits at `surface` (`#F9FAF6`), grouped sections sit on `surface-container-low` (`#F3F4F0`), and interactive or primary medication cards lift onto `surface-container-lowest` (`#FFFFFF`) with a subtle `outline-variant` (`1px`) border. Sticky headers and bottom navigation bars use solid surface tokens with a crisp `1px` `outline-variant` divider—never backdrop blur or glassmorphism.

## Shapes

Corners are softly rounded to feel welcoming and human without losing precision. Cards use `lg` (`16px`) or `xl` (`20px`) radii; buttons and inputs use `md` (`12px`) for clear interactive affordance; status pills and language toggles use `full` (`9999px`). Nested elements step down in radius (`inner ≈ outer − padding`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calm, predictable, and reassuring—never flashy or distracting, especially for elderly users. Interactive feedback (tapping a dose card, toggling large-print mode, switching language) responds within `120ms` using `ease-out`. Sheets and drawers enter smoothly over `240ms` with a decelerating curve and exit in `160ms`. All motion honors `prefers-reduced-motion` and animates only `transform`, `opacity`, and color.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, clear, reassuring, and plain-spoken. Write "Given at 8:05 AM by Nurse Maya" instead of "Administration logged: 08:05:00 UTC". Avoid clinical jargon where everyday language is clearer.
- **Capitalisation:** Sentence case across all headings, buttons, badges, and navigation labels.
- **Terminology:** Use "Medicines" (for patient/family views) and "Medications" (for clinical/admin views), "Care team" (not "Providers"), and "Given" / "Due next" / "Upcoming" for dose statuses. Always include an explicit, calm informational notice ("Informational summary only — not medical advice. Contact your care team for clinical questions.").
- **Button and action labels:** Action-oriented verb phrases ("View instructions", "Switch language", "Call care team") rather than generic "OK" or "Details".
- **Numbers, dates, and units:** Use `tabular-nums` for all times (`8:00 AM`, `2:00 PM`) and dosages (`500 mg`, `1 tablet`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
