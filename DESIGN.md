---
name: How much gasoline did the car use?
description: A fuel-use estimator for Brazilian cars, set like a roadside price board.
colors:
  board: "#F3F0E8"
  slat: "#E2DDD0"
  ink: "#141412"
  ink-muted: "#575349"
  panel: "#11110F"
  panel-raised: "#1E1D1A"
  panel-text: "#E9E5DA"
  panel-muted: "#A39E91"
  led-amber: "#FFB300"
  led-unlit: "#3A2E12"
  gasoline-red: "#B42318"
  ethanol-green: "#17663D"
  error: "#A51D14"
typography:
  board-xl:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "clamp(3.5rem, 2rem + 6vw, 7rem)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "0em"
    fontFeature: "'tnum' 1, 'lnum' 1"
    fontVariation: "'wdth' 75"
  board-lg:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "clamp(2.25rem, 1.5rem + 3vw, 3.5rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "0em"
    fontFeature: "'tnum' 1, 'lnum' 1"
    fontVariation: "'wdth' 75"
  display:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "clamp(2.5rem, 1.6rem + 3.6vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 70"
  headline:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "clamp(1.75rem, 1.4rem + 1.4vw, 2.5rem)"
    fontWeight: 800
    lineHeight: 1.0
    letterSpacing: "0em"
    fontVariation: "'wdth' 75"
  title:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0em"
    fontVariation: "'wdth' 85"
  body:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
    fontVariation: "'wdth' 100"
  body-sm:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
    fontVariation: "'wdth' 100"
  label:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.06em"
    fontVariation: "'wdth' 90"
  data:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0em"
    fontFeature: "'tnum' 1, 'lnum' 1"
    fontVariation: "'wdth' 100"
rounded:
  none: "0px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
  "9": "96px"
  "10": "128px"
components:
  button-primary:
    backgroundColor: "{colors.led-amber}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 24px"
    height: "56px"
  button-primary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.led-amber}"
  button-secondary:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "12px 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.board}"
  button-quiet:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 4px"
    height: "44px"
  input:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "12px 14px"
    height: "52px"
  board-row:
    backgroundColor: "{colors.slat}"
    textColor: "{colors.ink}"
    typography: "{typography.board-lg}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
  result-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.led-amber}"
    typography: "{typography.board-xl}"
    rounded: "{rounded.none}"
    padding: "24px"
  flap-cell:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.led-amber}"
    typography: "{typography.board-xl}"
    rounded: "{rounded.none}"
    width: "0.72em"
  nameplate:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    rounded: "{rounded.none}"
    padding: "16px"
---

# Design System: How much gasoline did the car use?

## Overview

**Creative North Star: "The Price Board"**

The site is a roadside fuel-price board that answers your question. A Brazilian station board is the most-read piece of typography on any road: a white enamel panel, fuel names stacked in heavy condensed capitals, and one number per row on its own slat, legible from a moving car. Every screen borrows that discipline. The number is the hero, the label says exactly what it is, and nothing decorative competes with either.

Two surfaces carry the whole identity. The **board** (off-white enamel, ink rules, slat rows) holds inputs, labels and explanations. The **panel** (matte black, amber digits in split-flap cells) holds results. Moving from the board to the panel is the moment the estimate lands, and the digits flip into place like a price change. The board is calm and readable, while the panel is where things move, and it moves only when a number changes.

This is a tool first (Operate mode): a driver on a phone must reach a result from the first screen. Expression lives in type, rules, the panel and motion, never in ornament. Rejected on purpose: purple or blue gradients, glassmorphism, glowing blobs, emoji icons, three identical feature cards, chat bubbles, pill buttons, drop shadows, stock photos, and the colours, logos or layouts of any real fuel company.

Direction pinned by the owner and approved on 2026-12-13 after a reference review (see References). No concept roll was run, because the brief named both the world and the first-surface experience.

**Key Characteristics:**
- One typeface (Archivo, variable width and weight) doing signage, body and board digits.
- Hard edges everywhere: 0px radius, 2px ink rules, no shadows.
- Two surfaces: light enamel board for input, black amber panel for results.
- Tabular numerals on every figure so digits never shift.
- Mechanical, decisive motion with short durations and no bounce.

## Colors

Enamel, ink and one lamp colour. The palette is deliberately narrow, so amber always means a result or the main action.

### Primary
- **LED Amber** (#FFB300): result digits on the panel and the fill of the one primary button per view. Never used as text on the board (1.58:1); on the board it only appears as a filled plate with an ink border and ink text (10.28:1).

### Secondary (fuel identity, data only)
- **Gasoline Red** (#B42318): gasoline numerals, labels and chart marks on the board (5.77:1 on board, 4.85:1 on slat). Red-on-white slat numerals are the classic generic price board.
- **Ethanol Green** (#17663D): ethanol numerals, labels and chart marks on the board (6.14:1 on board, 5.15:1 on slat).

### Neutral
- **Board** (#F3F0E8): page background and input fill. Warm enamel white, never pure #FFF.
- **Slat** (#E2DDD0): alternating board rows and price slats. Decorative contrast only (1.19:1 against board), so every functional boundary also gets an ink rule.
- **Ink** (#141412): text, 2px rules, input borders and focus rings on the board (16.2:1).
- **Ink Muted** (#575349): secondary text, units and source citations (6.73:1 on board, 5.65:1 on slat).
- **Panel** (#11110F): result panel and footer.
- **Panel Raised** (#1E1D1A): split-flap cells and panel sub-areas.
- **Panel Text** (#E9E5DA): labels on the panel (15.0:1).
- **Panel Muted** (#A39E91): units, ranges and notes on the panel (7.07:1 on panel, 6.31:1 on raised).
- **LED Unlit** (#3A2E12): the ghost "88" segments behind digits and the empty part of the gauge. Decorative only (1.42:1), never carries information.

### Status
- **Error** (#A51D14): error text and a 4px left bar on the failing field (6.62:1). Always paired with an icon and words, never colour alone.
- Success and "estimate" states use ink with an icon and words. There is no green success colour, so green always means ethanol.
- Warnings ("this car has no Inmetro data") use an amber plate: amber fill, ink border, ink text, the same construction as the primary button but not pressable.

### Named Rules
**The One Lamp Rule.** Amber marks the result and the single primary action on screen. If two amber things compete, one of them is wrong.

**The No Brand Pairing Rule.** Amber never sits beside a red or green fill, and red or green are never used as large fills: they are numeral and line colours on the enamel board only. Red with yellow, green with yellow and blue with yellow belong to real fuel companies.

**The Rule-Not-Tint Rule.** Boundaries are 2px ink rules, never tinted boxes or shadows. If you need to separate two things, draw a line.

No dark mode in v1. The black panel already gives the site its dark half, and one tested light board keeps AA contrast simple. Revisit only on request.

## Typography

**Font:** Archivo (Google Fonts, variable: `wdth` 62–125, `wght` 100–900), fallback `'Arial Narrow', Arial, sans-serif`. Loaded with `next/font/google` including the `wdth` axis, `latin` and `latin-ext` subsets (for accents in Portuguese and Spanish such as ã, ç, ñ).

One family does three jobs by moving along its width axis. Condensed and heavy (`wdth` 70–75, 800) it is the station sign. At normal width (`wdth` 100, 400) it is calm, readable body text. With `tnum` on, it is the price board's fixed-width digits. Tabular figures were verified in the browser: "1111111111" and "0000000000" render at the same width with `tabular-nums`.

### Hierarchy
- **Board XL** (800, wdth 75, clamp 3.5–7rem, line-height 0.9, tabular): the main result (litres, R$). One per screen.
- **Board LG** (800, wdth 75, clamp 2.25–3.5rem, tabular): board rows such as ethanol vs gasoline and comparison values.
- **Display** (800, wdth 70, clamp 2.5–4.5rem, 0.95): the hero question and story chapter titles. Uppercase allowed.
- **Headline** (800, wdth 75, clamp 1.75–2.5rem): section titles and the car nameplate model name.
- **Title** (700, wdth 85, 1.375rem): card and step titles.
- **Body** (400, wdth 100, 1rem/1.5): all running text, at most 68ch per line.
- **Body SM** (400, 0.875rem/1.45): citations, notices and helper text. Never smaller.
- **Label** (700, wdth 90, 0.8125rem, +0.06em tracking, uppercase): field labels, buttons, fuel names and units on the board.
- **Data** (600, 1rem, tabular): inline figures in tables, legs and history.

### Named Rules
**The Fixed Digit Rule.** Every number on the site uses `font-variant-numeric: tabular-nums lining-nums`. Digits never change width while they flip, count or reformat between locales.

**The Width-Not-Size Rule.** When Portuguese or Spanish text runs long, it wraps to another line first, then may narrow (`wdth` down to 75 for labels and headings only). It never shrinks the font size and never truncates. Body text always stays at `wdth` 100.

**The Uppercase Budget Rule.** Uppercase is for labels, buttons, fuel names and display lines of eight words or fewer. Sentences, help text and notices stay in sentence case.

## Layout

**Grid.** 4px base unit, spacing scale 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Content max width 1280px with 24px gutters (16px under 640px). 12 columns from 1024px up, 6 from 640px, 4 below.

**Density.** Operate density. Form rows sit 16px apart with groups 32px apart, and sections are 64px (mobile) to 96px (desktop) apart. The calculator never pads for drama.

**Breakpoints.**
- `xs` 360px: the minimum supported width. Everything must work here.
- `sm` 640px: two-column field pairs (gasoline and ethanol prices side by side).
- `md` 1024px: calculator splits into form (5 cols) and board/map (7 cols).
- `lg` 1280px: content max width reached. Only margins grow beyond it.

### First viewport (the calculator)
- **Desktop (≥1024px):** a slim header (wordmark, language switch, history), then the calculator. Left column: car picker, route and trip description, prices, and the Calculate plate. Right column: the map on top and the result panel below. The panel shows an idle state ("— — ,— L") until there is a result. The calculator starts within the first 160px of the page.
- **Mobile (<1024px):** header, then a one-line hero question, then the form directly. The map collapses into a 16:9 block under the route fields. After Calculate, the page scrolls the result panel into view (instant under reduced motion) and focus moves to the result heading.
- **The Calculator Is Still Rule:** no pinning, parallax, scroll-jacking, smooth-scroll library or scroll-triggered animation anywhere on the calculator page.

### Responsive rules
- Stacks, never shrinks: two-column groups become one column before any label drops below Label size.
- Board rows keep the label left and the number right down to 360px. Under 400px a row may stack the label above the number, but the number never wraps mid-figure (`white-space: nowrap` on figures, and Board XL scales down with clamp).
- Touch targets at least 44×44px, and primary buttons 56px tall on every size.
- The stop list (up to 10 stops) scrolls with the page, never in a nested scroll area.
- Compare-two-cars puts the cars side by side from 640px and stacks them below that, keeping row order aligned so values remain comparable.

### Room for Portuguese and Spanish
- Design and test every component with the longest of the three locales. Portuguese and Spanish run about 20–40% longer than English. Keep a pseudo-locale test that pads strings by 40%.
- No fixed widths or heights on anything that holds text. Buttons have a min-width and grow, labels may wrap to two lines, and headings to three.
- Typical long strings to test: "Consumo na estrada (km/L)", "Consumo en carretera (km/L)", "Preço do litro do etanol", "Distancia introducida manualmente".
- Numbers and currency always come from `Intl.NumberFormat` for the active locale (`R$ 1.234,56` in pt-BR and es, `R$1,234.56` in en). Layouts must accept either separator.

## Elevation & Depth

Flat. There are no shadows anywhere. Depth comes from three flat devices only:
1. **Rules:** 2px ink lines separate and frame (4px for the result panel's top edge).
2. **Surface swap:** board (light) vs panel (black) says "input" vs "output".
3. **Slat gaps:** board rows sit on the slat colour with 4px board-coloured gaps between them, like separate price slats.

**Shadow Vocabulary:** none. `box-shadow` is only used to draw focus rings when `outline` cannot.

## Shapes

Hard edges: `border-radius: 0` on every element, including inputs, buttons, chips, map container, focus rings and tooltips. The only round forms are functional: route stop markers (circles on the route strip) and the gauge arc. Borders are 2px solid ink on the board and 1px Panel Muted inside the panel. Split-flap cells show a 1px horizontal hinge line at 50% height in Panel.

## Components

### Buttons
Sign plates you press.
- **Primary** (one per view, usually "Calculate"): LED Amber fill, 2px ink border, ink Label text, 56px tall, 16px 24px padding, min-width 160px. Hover (pointer devices only): ink fill, amber text, 120ms. Press: moves down 2px onto a flat 2px ink under-plate (`translateY(2px)`, 100ms). Focus: 3px ink outline at 3px offset. Disabled: Slat fill, Ink Muted text, dashed 2px border, no hover, with a visible reason next to it.
- **Secondary:** Board fill, 2px ink border, ink text, 48px. Hover: ink fill, board text.
- **Quiet** (links in toolbars, "remove stop", "clear history"): no border, ink text with a 2px underline at 4px offset. Hover thickens the underline to 3px.
- **Destructive actions** (delete trip, clear all) use Secondary with an Error-coloured label and always ask for confirmation in place.

### Inputs
Plain enamel fields.
- 52px tall, Board fill, 2px ink border, Body text, Label above (never placeholder-as-label). Units sit inside the right edge in Ink Muted Label ("km/L", "R$/L").
- Focus: border stays ink and a 3px ink outline appears at 2px offset. Error: 4px Error bar on the left edge, an Error icon and message below, and `aria-describedby` linking the message.
- Number inputs accept both comma and point decimals and show the locale format on blur.
- The trip description textarea shows a live character count against its limit and the Gemini data notice directly under it, in Body SM.

### Car picker and Nameplate (car identity without photos)
- A combobox (brand, then model, then year, then version) with typeahead. Results are a list of nameplates, never image cards.
- **Nameplate:** brand in Label, model in Headline, year in a boxed 2px-ink cell, then engine, transmission and fuel in small spec chips (`FLEX`, `G`, `E`). The selected car shows its Inmetro city and highway km/L for each fuel as Data, with a "Source: Inmetro PBE, table date" line in Body SM.
- **No car photos.** The catalogue has 9,469 versions across 1,059 models and no body-type field, and no licensed source gives a matching photo per model and year. A wrong photo would be a false claim, so the car is shown as a nameplate instead.
- The picker states the catalogue's year coverage (read from the car JSON metadata) and offers "Type my own km/L" as a visible Secondary button, not a hidden link.

### Route
- Origin, destination and up to 10 stops as numbered rows (drag handle, place field, remove). Reorder by drag and also by "Move up / Move down" buttons for keyboard and screen readers.
- **Route Strip (signature):** a horizontal schematic of the trip under the map, drawn like a highway route sign. A 4px ink line with a circle per stop, the stop number in the circle, and the per-leg distance on the line in Data. On mobile it turns vertical. This is the element that animates as the route draws.
- The map container has 2px ink borders, 0 radius, and a "Type distance manually" fallback that is always visible.

### Price Board rows
- Board rows for gasoline and ethanol: fuel name in Label (Gasoline Red or Ethanol Green), price or result in Board LG in the same colour, on Slat with 4px gaps. They are used for fuel prices, ethanol vs gasoline, and the compare-two-cars table.
- The cheaper fuel's row gets a 4px ink left bar and a "Cheaper" Label. Never highlight by colour alone.

### Result Panel (signature)
- Panel background with a 4px ink top edge. Top line: "ESTIMATE" Label in Panel Text plus the method link. Main figure: litres in Board XL amber in flap cells, with the range below in Panel Muted ("between 41,2 and 47,8 L"). Second figure: trip cost in R$ in Board LG.
- **Flap cell:** Panel Raised background, 1px hinge line at mid-height, LED Unlit "8" ghost behind the digit. Each character (digit, separator, unit) has its own cell, with tabular width.
- **Fuel gauge:** a horizontal bar gauge styled like a fuel gauge (ticks every 1/4, 2px Panel Text rules). Its scale runs from the low to the high end of the estimate range, and the fill stops at the likely value. The ends are labelled with the real range values, not "E" and "F", because the car JSON has no tank size and the gauge must not imply one.
- The visible digits are `aria-hidden`. A visually hidden sentence ("Estimate: about 44.5 litres, between 41.2 and 47.8, costing R$ 271.45") is announced once by a polite live region after the digits settle.

### Navigation
- Slim header: a typographic wordmark (Display, wdth 70, no logo mark), a language switch showing `PT · ES · EN` as three Quiet buttons with the active one boxed in 2px ink, and a History link with a count.
- Footer on Panel: method link, data sources, Gemini notice and the project credit.

### History and empty, loading and error states
- History is a dense table of past trips (date, route, car, litres, R$) with per-row delete and "Clear all". The empty state is one sentence and a link back to the calculator.
- Loading uses the board's language (see Motion), never a generic spinner over the form.
- Service failures (Gemini, routes) show an amber warning plate inline at the affected step with a direct manual alternative button. The form never resets.

## Motion

Bold and mechanical, like a price board: short, decisive, no bounce, no float. Motion explains a change of number, state or place, and otherwise the page is still.

### Tokens
| Token | Value | Use |
|---|---|---|
| `ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Things arriving: panels, rows, gauge, route |
| `ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | On-screen moves: page wipe, story steps |
| `ease-flap-fall` | `cubic-bezier(0.55, 0, 1, 0.45)` | The top half of a flap falling (gravity, physical simulation only) |
| `ease-flap-land` | `cubic-bezier(0.2, 0.9, 0.3, 1)` | The bottom half landing, hard stop and no overshoot |
| `linear` / `steps(n)` | — | Loading chase and the story's scrubbed timelines |
| `dur-press` | 100ms | Press down |
| `dur-hover` | 120ms | Colour swaps on hover |
| `dur-ui` | 200ms | Menus, combobox list, tooltips, language swap |
| `dur-flap` | 140ms | One full flap (70ms fall + 70ms land) |
| `dur-reveal` | 600ms | Gauge fill, panel arrival |
| `stagger-cell` | 35ms | Between flap cells, left to right |
| `stagger-row` | 60ms | Between board rows and route stops |

Interface motion stays under 300ms. Only result reveals (≤ 1.2s total) and the story run longer, because they explain something. Exits are faster than entrances. Keyboard-initiated actions (moving a stop, switching a combobox option) never animate.

### Libraries
- **CSS transitions** for hover, press, focus, menus and tooltips (interruptible, no JavaScript).
- **GSAP** (`gsap` core, with `gsap.matchMedia()` for reduced motion) for the hero intro, flap digits, gauge and the result timeline.
- **GSAP DrawSVGPlugin** for the route strip.
- **GSAP ScrollTrigger** for the story section only.
- **Lenis** for smooth scrolling on the story page only, created on mount and destroyed on unmount.
- **View Transitions API** (CSS `::view-transition-*`, triggered from the Next.js router) for page and language transitions, with an instant fallback where unsupported.

### The moments
1. **Loading.** A row of LED Unlit segments under the action, where one amber segment chases left to right using `steps(8)`, 600ms per loop, linear. It only appears after 300ms, so fast responses show no loader. While Gemini reads the trip description, the fields it will fill show amber dashes in flap cells that flip once per second, and the button label reads "Reading your trip…". Library: CSS keyframes.
2. **Hero intro** (first visit per session only). The board slats drop in from 12px above with opacity 0→1, `ease-out`, 360ms, stagger 60ms. The hero question's display line then flips in character by character (`stagger-cell`). Total under 900ms, and the form is interactive from the first frame. Library: GSAP timeline.
3. **Flipping digits for results.** Each cell flips from its current character to the new one through up to 5 intermediate digits (fewer when close), with each flip lasting `dur-flap`. The top half folds down (`rotateX` 0→−90°, `ease-flap-fall`) and the bottom half lands (`rotateX` 90→0°, `ease-flap-land`). Cells start left to right at `stagger-cell`, so the whole number settles in ≤ 900ms. Separators and units flip once, and an unchanged cell does not flip. Only `transform` and `opacity` animate, using `backface-visibility: hidden` and `perspective: 400px` on the cell. Library: GSAP timeline.
4. **Fuel gauge fills.** After the litres settle, the amber fill bar scales from 0 to value (`scaleX`, origin left), 600ms, `ease-out`, ending at a hard stop with no wobble. The range band then fades in over 200ms. Library: GSAP (part of the result timeline).
5. **The route draws through each stop.** When a route resolves, the route strip line draws from origin to destination with DrawSVG at a constant 0.5ms per pixel of line (clamped to 400–1200ms), `linear`. Each stop circle stamps in (`scale` 0.9→1, opacity 0→1, 120ms `ease-out`) as the line reaches it, and the leg distance appears right after. On the Google map, the polyline appears in full (no animation) and the map fits the bounds once. Library: GSAP + DrawSVGPlugin.
6. **Hover and press.** Buttons swap colours in 120ms with `ease` (hover only under `@media (hover: hover) and (pointer: fine)`). Press is `translateY(2px)` in 100ms `ease-out`, and release is 160ms. Board rows on hover get a 4px ink left bar with no movement. Library: CSS transitions.
7. **Page transitions.** On a route change, the old page is wiped by a board-coloured plate moving left to right (`clip-path: inset(0 100% 0 0)` → `inset(0 0 0 0)`), 240ms `ease-in-out`, and the new page is revealed underneath. Library: View Transitions API.
8. **Language transitions.** Text elements swap with a short vertical flap: the old text moves up 6px and fades out in 100ms, and the new text comes from 6px below in 160ms `ease-out`. Visible numbers re-flip only the cells whose characters change between locales (for example `1,234.5` → `1.234,5`), which makes the locale change visible on the board itself. Layout must not jump, because heights grow with the new text and are not animated. Library: View Transitions API for text, with GSAP for the number cells.
9. **The scroll story: "How the number is made"** (its own page, linked from the result and the footer; never on the calculator page). The section is pinned while 5 steps scrub through a single board: (1) the car's Inmetro km/L rows light up with their source, (2) the distance splits into city and highway parts, (3) each adjustment factor slides onto the board with its citation or "assumption" tag, (4) the range forms around the likely value, and (5) litres × price flips into R$. A light parallax layer of road lane markings moves at 0.6× scroll speed behind the board. Each step's text is real DOM text that is readable without the animation. Library: GSAP ScrollTrigger (`pin`, `scrub: 0.5`) + Lenis (`lerp: 0.12`).

### Reduced motion (`prefers-reduced-motion: reduce`)
Reduced means gentler, not broken. It is set up through `gsap.matchMedia()` and a CSS media query.
- Flap digits become an instant swap with a 150ms opacity crossfade. Gauge and route appear complete with a 150ms fade. The hero intro is skipped.
- Loading becomes a static amber segment row with the text "Loading…" and no chase.
- Page and language transitions become a 150ms crossfade, with no wipe and no movement.
- The story uses no pin, no scrub, no parallax and no Lenis. The 5 steps render as a normal stacked article, each fading in once.
- Hover colour changes stay, but press movement is removed (a colour change remains).

## Accessibility

- **Contrast (WCAG 2.2 AA, measured):** ink on board 16.2:1, ink muted 6.73:1, gasoline red 5.77:1, ethanol green 6.14:1, error 6.62:1, amber on panel 10.5:1, panel muted 7.07:1, ink on amber 10.3:1. Amber is never text on the board. Slat and LED Unlit are decorative.
- **Focus:** always visible, 3px solid ink outline on the board and 3px amber outline on the panel, square (0 radius), 2–3px offset. Never removed, and `:focus-visible` is used for pointer users.
- **Keyboard:** the full flow works without a mouse, including stop reordering (Move up / Move down), the combobox (ARIA combobox pattern), the language switch, and history delete with confirmation. A skip link jumps to the calculator.
- **Screen readers:** flap digits and the gauge are `aria-hidden` behind one live-region sentence. Units are spoken in full ("litres", "kilometres per litre"). Fuel colours always come with the fuel name. Each step heading is a real heading in order.
- **Language:** `<html lang>` follows the active locale (`pt-BR`, `es`, `en`), and the language switch announces the change.
- **Targets:** at least 44×44px. Spacing between adjacent targets is at least 8px.
- **Text:** Body text 16px minimum and never below 14px, line length at most 68ch, and zoom to 200% without horizontal scrolling at 360px.
- **Forms:** visible labels, errors tied with `aria-describedby`, no colour-only states, and input is never lost on an error or service failure.

## Imagery & Icons

- **No photos and no illustrations of people.** The board, the panel, the route strip and real data are the imagery.
- **Icons:** Lucide (outline, 2px stroke, square caps and joins configured), 20px in body and 24px in buttons, always in ink or Panel Text. Icons support labels and never replace them. No emoji.
- **Map:** MapLibre GL JS with OpenFreeMap's greyscale Positron style (no key, free). The route line is drawn in ink at 4px and stop markers are ink circles with board numerals. Map attribution stays visible (compact control), as the OpenFreeMap and openrouteservice terms require.

## Do's and Don'ts

### Do:
- **Do** use Archivo with `tnum` for every number, Board XL for the single main result, and Label (uppercase, +0.06em) for fuel names and units.
- **Do** separate with 2px ink rules (#141412) and keep `border-radius: 0` everywhere.
- **Do** keep amber (#FFB300) for the result panel and the one primary plate per view.
- **Do** colour gasoline #B42318 and ethanol #17663D only as numerals, labels and lines on the board, always with the fuel name.
- **Do** label every result "Estimate" with its range and a link to the method, and cite every figure's source.
- **Do** let Portuguese and Spanish text wrap, then narrow labels and headings to `wdth` 75. Never shrink or truncate.
- **Do** run flips, gauge and route timing from the Motion tokens, and test each one with `prefers-reduced-motion: reduce`.

### Don't:
- **Don't** use gradients, glassmorphism, glows, blur effects, blobs, drop shadows or rounded pills.
- **Don't** use emoji icons, a grid of three identical feature cards, or a chat-bubble interface for the trip description.
- **Don't** use the brand, colours, logo or board layout of a real fuel company, and don't pair amber with red, green or blue fills.
- **Don't** show car photos, stock photos or any number that is not traceable to the car JSON, user input, the routed distance or a cited/approved factor.
- **Don't** pin, parallax, smooth-scroll or scroll-animate anything on the calculator page.
- **Don't** animate keyboard-initiated actions, use `ease-in` for interface responses, or exceed 300ms for interface motion.
- **Don't** use placeholder text as a label, or colour as the only signal of state.

## References

Reviewed in the browser on 2026-12-13 on desktop and mobile. Principles taken, not assets, text or layouts.

| Reference | What we take | What we do better |
|---|---|---|
| [Rotas Brasil](https://rotasbrasil.com.br/) | Route, R$/L and km/L in one compact panel above the fold | A strong single primary action, and a result that reads as one big number |
| [Serasa fuel calculator](https://www.serasa.com.br/calculadoras/calculo-combustivel/) | One colour reserved for the action, and a clear primary/secondary button pair | No hero pushing the calculator below the fold, and no stock photo |
| [Omni Calculator, fuel cost](https://www.omnicalculator.com/everyday-life/fuel-cost) | Units chosen inside the field, and a path for "I don't know my km/L" | Results that look different from inputs, with a payoff moment |
| [Wise](https://wise.com/br/) | Confident heavy type, numbers set as headlines, a two-colour discipline | Hard edges instead of pills |
| [Teenage Engineering](https://teenage.engineering/) | Panel-style labelling, strict grid, numbers as wayfinding | Plain words instead of cryptic labels |
| [Vestaboard](https://www.vestaboard.com/) | Real split-flap anatomy: fixed cells, centred characters, hinge line | Quick, decisive flips instead of slow ornamental ones |
| [GSAP](https://gsap.com/) | Staged, scroll-tied reveals for the story | None of its gradient blobs |
| [Station price board photo, AutoPapo](https://autopapo.com.br/curta/preco-postos-casas-decimais/) | White enamel panel, stacked condensed fuel names, numerals on separate slats | Generic colours only, with no brand marks |
| [ANP sign model, Agência Gov](https://agenciagov.ebc.com.br/noticias/202603/postos-devem-exibir-placa-explicando-isencao-imposto-diesel) | Regulated-notice voice: heavy uppercase, ruled table, the value as the biggest element | Applied to "every number cites its source" |

Not reviewable: GasBuddy and ViaMichelin (bot checks), fueleconomy.gov and Fuelly (did not load). UXKIN was not connected.

## Implementation notes

These tokens are the source of truth. The build step (step 4) maps them into Tailwind's `@theme` in `src/app/globals.css` and replaces the scaffold's Geist fonts with Archivo. Components use token names, never raw values. GSAP and Lenis are named in BRIEF.md's stack and are added as dependencies in that step.
