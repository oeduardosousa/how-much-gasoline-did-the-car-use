# References for the redesign

All seen on 2026-12-14 in the built-in browser. The brief asks for sources outside the AI and SaaS world, so most of these are printed or physical: a government road map, the Inmetro efficiency table, a paper strip map, a nomogram and school paper. Each entry says what we take and what we leave. No single reference is copied; each direction borrows one trait from several.

Mockups built from these: `docs/directions/caderneta.html` (A), `roteiro.html` (B), `regua.html` (C). Screenshots are in `docs/directions/shots/`.

## 1. Mapa Rodoviário Federal, Ministério dos Transportes (04/2024)

https://www.gov.br/transportes/pt-br/assuntos/dados-de-transportes/bit/mapas/Rodoviariofederal.pdf

- Observed: the road class is shown by colour and line weight, with federal roads in red and heavier than the rest. The land is a pale flat tint, so the roads carry all the contrast. Water names are set in spaced blue italic, which makes them read as a separate layer from the black place names. A white title strip and a boxed legend explain every symbol once.
- Take (B): the route as a red line with a white casing on pale land, black place names with a halo, and the "legend once at the bottom" idea instead of a helper line under every field. Blue italic became the voice for assumptions.
- Leave: the dense grid of road numbers, the boxed frame around the sheet and the official heraldry.

## 2. Inmetro PBE Veicular 2026 table (public copy)

https://static.ndmais.com.br/2026/03/Tabela-PBEV-2026_27_FEV-REV05-2-2.pdf (the gov.br original needs a login)

- Observed: a dense grid where rows are grouped by category. Ethanol and gasoline each get a city and a highway column. A–E efficiency letters run on a green-to-red ramp. A teal header band sits above many thin rows.
- Take (A, B): the fuel × city/highway table for the car's km/L, kept as four numbers in two rows, with the table's own name as the source line. This is where the app's figures come from, so the layout should look like the place the driver could check them.
- Leave: the A–E letters and the colour ramp (the app does not rate cars), the teal band and the tiny type.

## 3. AAA TripTik, The Henry Ford ("On Your Way with Triple A")

https://www.thehenryford.org/collections/explore/articles/on-your-way-with-triple-a

- Observed: a long trip split into narrow strip pages bound at the top, each strip a slice of the route running down the page. An AAA agent marked the route by hand in coloured marker, and the notes sit beside the road at the point where they apply. The Detroit to Florida example used 14 strips.
- Take (B): information placed along the trip instead of in numbered steps. "Na saída" holds the car and the tank, "No caminho" holds the road conditions and the trip text, "Na chegada" holds the prices and the answer. On a phone the page itself becomes the strip: one red rail runs down the side.
- Leave: the spiral binding, the paper texture and the agent's handwriting.

## 4. Nomogram (parallel scales)

https://en.wikipedia.org/wiki/Nomogram

- Observed: three parallel scales. A straight index line laid across two known values cuts the third scale at the answer. The scales are logarithmic, so multiplication and division turn into straight lines. Printed nomograms are black hairlines, fine ticks and one index line.
- Take (C): the calculation drawn as it is. Distance ÷ km/L = litres, and litres × price = cost. The ±20% Inmetro range becomes a red fan from one value to a stretch of the other scale, so the range is drawn instead of only written. The ethanol line crossing the gasoline line shows how close the two costs are.
- Leave: the engineering look (no grids, no mono labels, no tables of constants) and any scale the driver has to read to three digits. The answer is always written in large type at the crossing.

## 5. Papel almaço (UVV guide "Uso do papel almaço", figure 1)

https://disciplinas.uvv.br/assets/docs/uso_papel_almaco.pdf

- Observed: pale blue horizontal rules at an even pitch, with one or two red vertical margin lines. Writing sits on the rule and the margin holds dates and marks.
- Take (A): the ruled page with a red margin, used as a logbook. Each trip is one line, and the margin holds the date and the "nova" mark. What the driver typed is in blue pen, sourced figures and results are in black print, assumptions are in pencil (grey, dashed, "dá pra apagar") and errors are in red pen. This maps the honesty rules (sourced, assumed, typed) onto marks people already know from paper.
- Leave: handwriting fonts, paper texture, holes and the yellowed tone.

## 6. QualP (shown as what to avoid)

https://qualp.com.br/#/

- Observed: the typical Brazilian trip-cost tool. A marketing modal opens over a full-screen map, a floating dark form sits on top, and ad banners compete with the result.
- Take: nothing visual. It confirms that drivers already think in route, tolls and fuel, in that order, and that the result gets lost when the map, the ads and the form compete.
- Leave: all of it. None of the three directions puts the form on top of the map.

## Rejected or blocked

- **Flighty** (https://flighty.com/), opened and rejected. It is a standard SaaS marketing page (dark hero, device mockups, feature grid), which is the look the brief asks us to avoid.
- **Spritmonitor** (https://www.spritmonitor.de/) and **Fuelly** (https://www.fuelly.com/), blocked. Both sit behind a Cloudflare bot check, which we did not bypass. They were meant as references for fuel logbooks; the papel almaço page covers that idea for A.
