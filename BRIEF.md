# Brief: How much gasoline did the car use?

A web app that estimates how much fuel a car used, or will use, on a trip, and what it cost. Brazilian cars, three languages, free to run. A portfolio project that must also work for a real driver.

## Audience

- **Primary: portfolio reviewers** (recruiters, hiring managers, engineers) judging the work in a few minutes, often on desktop, sometimes on a phone from a shared link.
- **Also: real drivers in Brazil** planning or reviewing a trip, mostly on a phone, who know their car but not its official consumption figures.
- Spanish and English speakers driving a Brazilian-market car (tourists, neighbours from Mercosur countries, international reviewers).

## Goals

The project must prove four things, equally:

1. **AI integration done safely.** Gemini extracts trip details with a schema, the server validates them, the description is treated as data, and the model never does the math.
2. **Front-end and motion craft.** A distinct printed-road-map identity ("Roteiro", DESIGN.md), motion only where it explains a change, responsive and accessible.
3. **Data and correctness.** Real Inmetro (PBE Veicular) figures through a repeatable, validated pipeline; pure, unit-tested calculation functions; honest ranges.
4. **Product thinking.** A clear flow, three languages, empty/loading/error states, and a manual path that keeps working when an API fails or a quota ends.

## Content

- Car catalogue: brand, model, version, year, engine, transmission, fuel type, city and highway km/L for gasoline and ethanol, with source and table date. Only from official sources (see Assumptions).
- Interface copy in `en`, `pt-BR`, `es`, from translation files.
- A short "how this is calculated" explanation, with every adjustment factor cited or marked as an assumption.
- No on-site notice about Gemini reading trip descriptions (owner decision, 2026-12-14); the README says it.
- No testimonials, user counts, partner logos or real fuel-company branding.

## Features

1. **Pick a car.** Searchable by brand, model, year and version. If a car has no data, the user types their own km/L; the app never guesses silently. The car picker states plainly that the catalogue only holds cars from 2009 onwards (the first year Inmetro published), so older cars need their own km/L. It also says that not every model is listed. For a missing car, the app can work out km/L from two fill-ups (distance driven ÷ litres of the second fill), and a search with no match offers this. The year range shown comes from the car JSON's coverage metadata, not a hard-coded number, so it stays true if a year is added or dropped.
2. **Route.** Place autocomplete (openrouteservice) for origin, destination and up to 10 ordered stops (add, remove, reorder). Total and per-leg distance, route drawn on the map (MapLibre with OpenFreeMap tiles). Or type the distance manually. A drawn route fills the city/highway split from its speeds (highway is an unbroken run of at least 10 km above 60 km/h, the rest is city; an assumption); a description or the slider overrides it.
3. **Describe the trip in your own words.** Gemini extracts city/highway share, traffic, air conditioning and load. Missing essentials are asked for, not guessed.
4. **Review extracted details.** Every extracted field is editable before calculating.
5. **Result.** Litres (likely value and range), trip cost in R$, and how it was calculated. Labelled as an estimate.
6. **Ethanol vs gasoline.** For flex cars, cost of the same trip on each fuel, using the car's own km/L for each and the prices the user enters.
7. **Compare two cars.** Same trip, two cars side by side.
8. **Trip history.** Saved in the browser (localStorage) only, with delete per trip and clear all.
9. **Fuel price fields.** Gasoline and ethanol price per litre, entered by the user.

Units everywhere: km, litres, km/L, R$. Number formatting follows the active locale.

## Acceptance criteria

- [ ] A visitor reaches a result from the first screen without scrolling to find the calculator.
- [ ] The site states, in all three languages, that the catalogue covers only cars from 2009 onwards (range read from the car JSON), and points older cars to manual km/L.
- [ ] Every number shown traces to the car JSON, the user's input, the routed distance, or a cited/approved factor. Results carry an "estimate" label and a range.
- [ ] Calculation functions are pure and covered by unit tests; 5 sample trips recalculated by hand match the site.
- [ ] Gemini runs only on the server, returns schema-validated JSON, never returns litres or prices, and handles vague, contradictory and malicious descriptions in all three languages (mocked tests).
- [ ] Routing and place search run on a server-only openrouteservice key; the browser bundle contains no key at all. A bundle check proves no server key ships.
- [ ] With Gemini or the route service unavailable, the manual form still produces a result.
- [ ] Inputs validated and length-limited; per-visitor rate limiting and timeouts on both integrations.
- [ ] All UI text in `en`, `pt-BR` and `es`; no hard-coded strings; longer PT/ES text does not break layouts.
- [ ] Default language: browser language when it is en/pt/es, otherwise PT-BR. The user can switch at any time.
- [ ] Keyboard usable, visible focus, WCAG 2.2 AA contrast, `prefers-reduced-motion` respected.
- [ ] Works on mobile (360 px) and desktop; no console errors; lint, typecheck, tests and production build pass.
- [ ] History lives only in the browser and can be deleted.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router)** | Static pages plus server Route Handlers in one project, so the Gemini and openrouteservice keys never reach the browser. First-class, zero-config on Vercel. |
| Language | **TypeScript** (strict) | Shared types between the car JSON, the Gemini schema and the calculation functions. |
| Styling | **Tailwind CSS** | Tokens from DESIGN.md as theme variables; no runtime CSS cost. |
| i18n | **next-intl** | App Router support, locale routing and middleware detection, ICU plurals, locale number/currency formatting. |
| Car data | **Static JSON** in the repo, built by a repeatable import script | No database, versioned in git, bundled at build time. |
| Validation | **Zod** | One schema validates Gemini output, API inputs and the car JSON. |
| AI | **Gemini** via the official Google Gen AI SDK, model name from an environment variable | Server-only; structured output with a schema. |
| Maps | **openrouteservice** (HeiGIT) directions and geocoding, server key; **MapLibre GL JS** with **OpenFreeMap** tiles, no key; **ViaCEP** (server side, no key) for the neighbourhood of Brazilian addresses (owner approval, 2026-12-14) | Free with no card and no paid tier: at the limit requests fail, they are never billed. Changed from Google Maps on 2026-12-14 (owner approval: no payment ever). |
| Motion | CSS transitions and keyframes only | Defined in DESIGN.md. GSAP and Lenis were removed with the 2026-12-14 redesign: the new design has no scroll-driven motion. |
| Tests | **Vitest** for units; Playwright for the main flows | Fast pure-function tests; real-browser checks for flows and i18n. |
| Storage | `localStorage` | Trip history without login or database. |

Package manager: npm. Node: current LTS. Versions: current stable at scaffold time.

## Deployment

- **Vercel Hobby (free).** Preview deployments first; production only with the owner's approval.
- **Domain:** a domain the owner already has (name to be confirmed). The Vercel project must list it. No key runs in the browser, so no website restrictions are needed.
- Environment variables set by the owner in Vercel and `.env.local`; `.env.example` holds placeholders only.

## Assumptions

- No official API gives Brazilian fuel consumption. Inmetro (PBE Veicular) publishes PDF tables; they are imported by a script and spot-checked. FIPE lists cars and prices, not consumption.
- Inmetro tables will not cover every car, year or version; those cars use user-entered km/L.
- The project must never cost money. Google Maps was dropped because it needs a billing account. openrouteservice's free Standard plan (0 €, no card) allows 2,000 routes and 3,000 place searches a day; at the limit the app falls back to typed distance. Its terms require the credit "© openrouteservice by HeiGIT | Data from OpenStreetMap". Gemini uses a project without billing for the same reason.
- Gemini free-tier limits vary by model; free-tier prompts may be used by Google to improve its products. The site no longer says so (owner decision, 2026-12-14).
- Adjustment factors (traffic, A/C, load, style) need a cited source; any factor without one is an assumption the owner approves before use.

## Open questions

1. Which domain name, and is it already pointed at Vercel?
2. Per-visitor rate limiting with no database: Vercel Firewall rules, a free KV tier, or in-memory best-effort? Decide in step 5.
3. Which Inmetro years are published and usable, and how many common cars are missing?
4. Which Gemini Flash model and free-tier limits are current when step 5 starts?
5. Should fuel price fields be pre-filled from ANP weekly averages, or stay user-entered only?
6. Which sources, if any, support the traffic, A/C, load and driving-style factors?
