# How much gasoline did the car use?

A web app that **estimates** how much fuel a car used, or will use, on a trip, and what it costs. It covers cars sold in Brazil, in English, Portuguese (PT-BR) and Spanish, and it is built to run entirely on free tiers.

**Live site: https://how-much-gasoline.vercel.app**

![A route from São Paulo to Campinas on the map, with the car's figures and the estimate](docs/screenshots/desktop-map.png)

## What it does

- **Pick a car** by brand, model, year or version from Inmetro's published figures, or type your own km/L. It can also work out km/L from two fill-ups.
- **Set the route** with place suggestions and up to 10 ordered stops, drawn on a map, or just type the distance.
- **Describe the trip in your own words.** Gemini reads city/highway share, traffic, air conditioning and load into editable fields. It asks about what is missing instead of guessing.
- **See the estimate:** litres with a range, trip cost in R$, and every factor that was applied.
- **Compare** ethanol with gasoline on flex cars, or two cars on the same trip.
- **Keep a history** in your browser only, with delete and clear all.

| Result and ethanol vs gasoline | Phone, in Portuguese |
|---|---|
| ![Estimate panel with range, cost and ethanol against gasoline](docs/screenshots/desktop-result.png) | <img src="docs/screenshots/mobile-result.png" alt="The same result on a phone, in Portuguese" width="300"> |

| How it was calculated | The method, step by step |
|---|---|
| ![List of the factors applied to one result, each marked cited, derived or assumption](docs/screenshots/desktop-method.png) | ![Scroll story working one example trip through the calculation](docs/screenshots/desktop-how-it-works.png) |

The screenshots show a production build with live route and Gemini calls. The fuel prices in them (6.29 and 4.29 R$/L) are example input typed by hand, not market data.

## Data sources

| What | Source |
|---|---|
| City and highway km/L, per fuel | [Inmetro, Programa Brasileiro de Etiquetagem Veicular (PBE Veicular)](https://www.gov.br/inmetro/pt-br/assuntos/regulamentacao/avaliacao-da-conformidade/programa-brasileiro-de-etiquetagem/tabelas-de-eficiencia-energetica/veiculos-automotivos-pbe-veicular): yearly tables, 2009–2026 |
| Places and routes | [openrouteservice](https://openrouteservice.org) by HeiGIT, data from OpenStreetMap |
| Neighbourhood of Brazilian addresses | [ViaCEP](https://viacep.com.br) |
| Map | [OpenFreeMap](https://openfreemap.org) tiles with [MapLibre GL JS](https://maplibre.org) |
| Reading the trip description | [Gemini](https://ai.google.dev) |
| Fuel prices | Typed by the user. The app never fills them in. |

The catalogue has 9,469 entries, built by a repeatable script (`npm run data:fetch`, `npm run data:import`) that rejects blank, contradictory or impossible rows instead of repairing them. A [spot check](data/spot-check.md) of 36 rows against the PDFs matched on every field. The PDFs are not redistributed; only the factual figures are extracted, with attribution.

## How the estimate works

1. Start with the car's Inmetro km/L for the fuel, city and highway. Inmetro already adjusts these for real-world driving, including air conditioning, so the app does not count that twice.
2. Split the distance into city and highway and divide each part by its own km/L. With no information, the split is 55/45, which reproduces the "combined" column of the 2026 table.
3. Adjust for what you told it:

   | Factor | Effect | Basis |
   |---|---|---|
   | Extra load | −1% fuel economy per 45 kg | Cited: US Department of Energy |
   | Aggressive driving | −10% to −40% city, −15% to −30% highway | Cited: US DOE / AFDC. The midpoint used as the likely value is an assumption |
   | Heavy traffic | Highway part driven at the city km/L | Assumption |
   | "Mostly highway" or "mostly city" with no figure | 20/80 or 80/20 | Assumption |
   | Extra adult with no weight given | 75 kg | Assumption |

4. Give a **range**, not one number: Inmetro says 90% of drivers fall within ±20% of the published figure.

Every factor is listed with its status in [docs/estimate-factors.md](docs/estimate-factors.md), and the result panel shows the ones it used.

**The AI never does the math.** Gemini only turns free text into a fixed set of fields. The server checks its answer against a schema, the text is treated as data rather than instructions, and pure, unit-tested functions calculate litres and cost.

## Limits

- **It is an estimate, not a measurement.** Tyres, maintenance, hills, weather, fuel quality and your own driving all change the real figure.
- Cars older than 2009, and some models and versions, are not in the catalogue. Electric, plug-in hybrid and diesel vehicles are left out.
- Manual km/L uses one value for both city and highway.
- Elevation is not taken into account.
- The free tiers run out. openrouteservice allows 2,000 routes and 3,000 place searches a day, and Gemini has its own quota and is sometimes busy. The app then says so, and typing the distance and details still works.
- Trip descriptions are sent to Google, which may use free-tier text to improve its products. The site itself does not show a notice about it.
- Rate limits are kept in memory per server instance, so they are best effort.

## Built with

Next.js (App Router), TypeScript, Tailwind CSS, next-intl, Zod, GSAP, Lenis, MapLibre GL JS, Vitest. No database and no login.

## Run it locally

Needs Node 24. Copy the template and add your keys (both are free with no card, see [docs/services-setup.md](docs/services-setup.md)):

```powershell
Copy-Item .env.example .env.local
```

```powershell
npm install
```

```powershell
npm run dev
```

Without keys the app still calculates: type the distance and fill in the details yourself.

```powershell
npm run lint; npm run typecheck; npm test; npm run build; npm run check:bundle
```

The last command checks that no server key or variable name reaches the browser bundle.

## Deploy to Vercel

Set these in the project's Environment Variables, for Preview and Production. None starts with `NEXT_PUBLIC_`.

| Variable | Value |
|---|---|
| `ORS_API_KEY` | Secret. openrouteservice key |
| `GEMINI_API_KEY` | Secret. Google AI Studio key, in a project without billing |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.1-flash-lite` (optional) |

No key reaches the browser, so no website (referrer) restriction is needed. Do not add one to the Gemini key: the server calls Google without a referrer and would be refused. Restrict it to the Generative Language API instead.
