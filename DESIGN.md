# Design: Roteiro

Approved on 2026-12-14 from three mockups (`docs/directions/`). This replaces the earlier signage design entirely. References and what each one gave are in `docs/REFERENCES.md`.

## Idea

The calculator is laid out like a printed road map. The trip is a red road on pale land. The form is placed along that road: what you set before leaving, what happens on the way, and what you pay on arrival. The answer is marked on the road itself, as a tick every so many litres.

Signature element: **the road**. One red line with a white casing, used in three places and nowhere else:

1. the strip map at the top (the real route, or a straight schematic road when there is only a distance);
2. the rail that joins the three parts of the form (horizontal on wide screens, vertical down the left edge on narrow ones);
3. the litre ticks along the route in the result.

Everything else stays quiet so the road stands out.

## Origins

| Choice | Origin |
| --- | --- |
| Red route with white casing on pale land | Federal roads on the Mapa Rodoviário Federal (Ministério dos Transportes, 2024): road class by colour and weight, land as a flat tint. |
| Form laid out along the trip (Na saída, No caminho, Na chegada) | AAA TripTik strip maps: the notes sit beside the road where they apply, not in numbered steps. |
| Blue italic for assumptions | Water names on printed maps: a separate, quieter layer set in spaced blue italic. |
| A legend at the bottom instead of a helper line under every field | The legend box of a printed map: each symbol is explained once. |
| km/L as a small fuel × city/highway table with its source line | The Inmetro PBE Veicular table, where the numbers come from. |
| Overpass | A road-sign grotesque (it descends from Highway Gothic): legible at small sizes, wide numerals, and it has a real italic for the assumption layer. |
| Litre ticks along the route | Mile markers on a road: distance read as something you pass. |

## Colour

All colours are tokens in `src/app/globals.css` (`@theme`). Components use the token names, never raw values.

| Token | Value | Role |
| --- | --- | --- |
| `page` | `#f6f7f3` | Page background. A cool off-white, the paper of a printed map. Not cream. |
| `land` | `#e6eadf` | The strip map's land, and the only filled surface (open menus' hover rows, the empty strip). |
| `ink` | `#1b211f` | Text, field values, selected segments, the end-of-trip dot, gasoline figures. |
| `ink-2` | `#4b5550` | Labels, secondary lines, source lines. 7:1 on `page`. |
| `hair` | `#c7cdc3` | Rules between rows and sections. Decorative only, never the only boundary of a control. |
| `field` | `#69736d` | Input and segmented-control borders (1.5px). 4.5:1 on `page`. |
| `road` | `#c42a1e` | The road (route line, rail, primary button). White text on it is 5.7:1. |
| `road-dark` | `#8f1d14` | Leg distances on the map, error text. 8.3:1 on `page`. |
| `note` | `#235a8c` | Assumptions (always italic), links, focus ring. 6.7:1 on `page`. |
| `ethanol` | `#276b35` | Ethanol figures and its line in the fuel table. Gasoline is `ink`. 6:1 on `page`. |
| `water` | `#c9d7d8` | Water on the strip map. |
| `hatch` | `#8d968f` | The city share, hatched like built-up areas on a printed map (on white, 3px stripes at 135°). |
| `placeholder` | `#6b746f` | Placeholder text in fields. 4.8:1 on white. |

Proportion: mostly `page` and `ink`; `land` only in the strip; `road` appears as lines and exactly one filled button per screen; `note` only where something is assumed or linked.

There is no dark theme. A printed map has one paper.

## Type

Overpass (Google Fonts through `next/font`, variable weight, normal and italic, latin and latin-ext). Numbers use `tabular-nums lining-nums` (`.num`).

| Use | Size / line height | Weight |
| --- | --- | --- |
| Trip title (h1) | 34px / 1.1 (27px under 760px) | 800, −0.02em |
| Part heading (h2: Na saída, No caminho, Na chegada) | 26px / 1.1 | 800 |
| Part subline | 15px | 500, `ink-2` |
| Litres answer | 64px / 0.95 (56px narrow) | 900, −0.035em |
| Cost answer | 30px | 800 |
| Body | 17px / 1.45 (16px narrow) | 400 |
| Field value | 17px | 600 |
| Label | 14px | 500, `ink-2` |
| Small (sources, notes) | 13–14px | 400 |

Labels and headings are sentence case. Nothing is uppercase or letter-spaced.

## Layout

- Container: 1300px max, 40px side padding (18px under 760px).
- Order on the home page: header, trip title, strip map, stops row, the three parts on the rail, legend, compare, saved trips, link to how the calculation works, footer.
- Strip map: full container width. With the map it is 360px tall from 760px and 260px below; the straight road alone is 240px and 200px. Credits sit inside the map's bottom-left corner on wide screens and under it on narrow ones.
- Stops row: one field per place, wrapping in a grid of `minmax(220px, 1fr)` columns, with the route actions (add a stop, draw the route, type the distance instead) at the end and the total distance in bold.
- The three parts: from 1100px, three columns (`1fr 1.25fr 1fr`, 44px gap) under a horizontal 4px red rail with an open circle over the first part and a filled circle over the last. Below 1100px, one column (max 720px) with the rail running down the left edge, 34px in from the text.
- Legend: four columns from 760px, two below. Each entry starts with its sample (red road, a tick, a blue italic figure, a range bar) and explains it once. The km/L source is on the car itself.

## Components

- **Field:** white, 48px tall, inset 1.5px `field` border, square corners. Focus adds a 2.5px `ink` inset border plus the `note` focus ring. Label above in 14px `ink-2`. Units sit inside the field on the right in `ink-2`.
- **Segmented control:** a row of options inside one 1.5px border; the chosen one is filled `ink` with white text. Native radio inputs underneath, so arrow keys work.
- **Primary button (Fazer a conta):** full width of its column, 54px, `road` fill, white 18px 800 text, left aligned with an arrow on the right. One per screen.
- **Secondary button:** white with a 1.5px `ink` inset border, 15px 700.
- **Text action:** `note` link with a 1px underline 4px below.
- **Assumption:** 14px italic `note`, directly under the value it explains, ending with how to change it.
- **Error:** 14px `road-dark` text under the field, with the field's border turning `road-dark`. The first invalid field gets focus.
- **Combobox lists (car, places):** white panel under the field, 1.5px `ink` border, rows with a `land` background on the active row. No animation.
- **Fuel table:** rows with `hair` rules, fuel name left (ethanol in `ethanol`), figures right in tabular numerals.
- **Disclosure:** native `<details>` with a 15px 700 summary.

## States

- **Strip, empty:** the schematic road with an open circle labelled with the first place (or "Saída" in `ink-2`) and a filled dot with the last place (or "Chegada").
- **Strip, distance typed:** the schematic road with the distance on it.
- **Strip, route found:** the MapLibre map (OpenFreeMap positron; background set to `land`, water fills to `#c9d7d8`, the base map's own names at 50% opacity) with the route in `road` over a white casing, an open circle at the start, small open circles at the stops, a filled dot at the end, the place names and the leg distances. North stays up: rotation and pitch are off, so ticks keep their angle.
- **Strip, loading:** the schematic road stays; the route actions say what is happening.
- **Route or map failure:** the message under the stops with a button to type the distance; the schematic road keeps working.
- **Result, idle:** under the prices: what a missing price means for the answer.
- **Result, done:** litres, cost, range, the ticks on the road, ethanol vs gasoline, save, compare, and the sources behind a disclosure.
- **Result, stale:** the old answer is dimmed to 55% with a line saying the trip changed and the button to redo the sum.
- **Gemini failure, rate limit or "not a trip":** a short line in `road-dark` under the description; the fields below stay usable.

## Motion

Motion must explain a change. Everything else is instant.

- **Litre ticks:** when a result arrives, the ticks appear along the road from start to end, 50ms apart, each fading in over 180ms (`ease-out: cubic-bezier(0.23, 1, 0.32, 1)`). It shows litres being used along the trip. With reduced motion they appear at once.
- **Answer:** fades in over 200ms with a 4px rise, only when a new result replaces nothing or a stale one.
- **Schematic road:** when a typed distance first appears, nothing moves; the road is already there.
- **Press:** buttons scale to 0.98 for 100ms.
- **Menus and lists:** no animation, so keyboard use never waits.
- No scroll-driven motion, no smooth-scroll library, no camera moves on the map (it fits the route instantly).

## Writing

- Portuguese first, written by and for Brazilian drivers; English and Spanish follow the same plain voice.
- Say each thing once, in as few words as it needs. No helper text that repeats what a control shows.
- Use the words drivers use: fazer a conta, trecho, parada, rodar, abastecer, tanque, cidade, estrada, km/L.
- No reassurance, no self-praise, no slogans, no em dashes, no lists of three for rhythm.
- Every result is called an estimate and shows its range. Every figure names its source, or is marked as an assumption in blue italic.
- Credits that the services require (openrouteservice, OpenStreetMap, OpenFreeMap) and the Gemini data notice are always visible where the service is used and in the footer.

## Accessibility

- WCAG 2.2 AA: text and controls meet the contrast listed above. The road red is never the only way to tell something apart.
- Full keyboard use: comboboxes follow the ARIA pattern, stops can be reordered with buttons as well as dragged, and focus moves to the result heading after a calculation.
- Visible focus: a 3px `note` outline, 2px offset, on every control.
- Reduced motion: the tick stagger and the answer fade are removed.
- 360px wide works without sideways scroll; long Portuguese and Spanish strings wrap and never truncate a label.
- The map is a labelled region; its content is also in text (places, leg distances, total).

## Avoid

The earlier signage style and the stock AI looks: cream backgrounds with serif headlines, gradient glows, glass, bento grids, rounded cards with soft shadows, pill buttons, monospace labels, numbered step squares, icon-in-a-circle rows, emoji, uppercase tracked labels, small caps eyebrows, and helper paragraphs under every field.
