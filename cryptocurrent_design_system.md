---
name: "CryptoCurrent"
description: "A crisp, institutional-grade dark-navy fintech design system with teal accents, tabular monospace precision, and clear semantic gain/loss indicators."
---

## Overview

CryptoCurrent is a live cryptocurrency and fiat currency market workspace built for active traders, analysts, and portfolio watchers who need instant price legibility without visual noise. The aesthetic is modern crypto-exchange fintech: clean, disciplined, and professional. A deep obsidian-charcoal canvas (`#0B0E11`) paired with elevated graphite surfaces (`#181A20` and `#1E2329`) reduces eye strain during extended market monitoring, while a restrained teal accent (`#2DD4BF`) guides focus to active filters, the brand wordmark, and primary interactive controls.

## Colors

The palette anchors on a deep crypto-exchange obsidian ground (`#0B0E11`) and elevated charcoal surfaces (`#181A20`), reserving teal (`#2DD4BF`) strictly for brand emphasis and active states. Semantic green (`#10B981`) and rose (`#F43F5E`) communicate positive and negative 24-hour market movements—never used decoratively—while amber (`#F59E0B`) signals cached or rate-limited data states. Both dark mode (default) and light mode tokens are supported for the header theme toggle.

```yaml
colors:
  teal-accent: "#2DD4BF"
  deep-navy: "#0B0E11"
  navy-surface: "#181A20"
  gain: "#10B981"
  on-gain: "#002113"
  gain-container: "#003824"
  on-gain-container: "#6FFBBE"
  loss: "#F43F5E"
  on-loss: "#1E1E1E"
  loss-container: "#40000D"
  on-loss-container: "#FFB2B7"
  warning: "#F59E0B"
  on-warning: "#2A1700"
  warning-container: "#472A00"
  on-warning-container: "#FFDDB8"
  light:
    primary: "#006B5F"
    on-primary: "#FFFFFF"
    primary-container: "#B5FFF1"
    on-primary-container: "#00201C"
    surface: "#F8FAFC"
    surface-container-low: "#F1F5F9"
    surface-container: "#FFFFFF"
    surface-container-high: "#E2E8F0"
    on-surface: "#0B0E11"
    on-surface-variant: "#474D57"
    outline: "#CBD5E1"
    outline-variant: "#E2E8F0"
  dark:
    primary: "#2DD4BF"
    on-primary: "#00201C"
    primary-container: "#0F2E2A"
    on-primary-container: "#62FAE3"
    surface: "#0B0E11"
    surface-container-low: "#12161C"
    surface-container: "#181A20"
    surface-container-high: "#1E2329"
    on-surface: "#EAECEF"
    on-surface-variant: "#848E9C"
    outline: "#3B424D"
    outline-variant: "#2B3139"
```

## Typography

CryptoCurrent pairs **Mulish** for crisp geometric headings and wordmark presence, **Instrument Sans** for clean, high-legibility interface labels and table headers, and **Source Code Pro** with `tabular-nums` for all prices, percentages, market caps, and ranks so columns align vertically at a glance.

```yaml
typography:
  display-md:
    fontFamily: "Mulish"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Mulish"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Mulish"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Mulish"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The workspace uses a fluid container capped at `1280px` on desktop with `24px` horizontal page margins on desktop/tablet and `16px` on mobile. An 8px base spacing grid (with a 4px half-step for tight cell alignment) keeps header controls, filter bars, and table rows aligned. On mobile viewports (`< 768px`), the top bar wraps search cleanly below the brand and toggles, and the market table scrolls horizontally inside a bordered container while keeping rank and coin name legible.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 24px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on tonal surface stepping (`surface` -> `surface-container-low` -> `surface-container` -> `surface-container-high`) paired with subtle `1px` `outline-variant` borders rather than heavy drop shadows. Interactive table rows shift cleanly to `surface-container-high` on hover without layout shift.

## Shapes

Corners are crisp and restrained: `6px`–`8px` for inputs, dropdowns, and buttons; `12px` for the market table container and status banner; and `9999px` (pill) for filter chips, segmented currency/theme toggles, and coin badges.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and understated—100ms ease-out for hover states, star toggles, and chip selections, and 180ms ease-out for dropdown menus and theme switches. Price rows and sparklines never animate continuously. Respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is concise, factual, and scannable—never promotional. Headings and column labels use title or sentence case consistently (`Market Cap`, `24h Change`, `7d Trend`). Status banners state the condition and recency plainly (`Rate limited, showing cached data from 3 min ago`). Numeric values use `tabular-nums` with standard currency prefixes (`$`, `Rs `) and compact suffixes (`T`, `B`, `M`) for market cap.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Banner** → `@components/banner.html` — `banner-info`, `banner-with-action`, `banner-dismissible`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
