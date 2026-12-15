# Prompt workflow: How much gasoline did the car use?

## Decisions from the interview

| Topic | Decision |
|---|---|
| Cars | Brazilian market |
| Languages | English, Portuguese (PT-BR), Spanish |
| Units (assumed) | km, litres, km/L, R$ in all three languages |
| AI | Gemini reads the trip description; code does the math |
| Distance | Google Maps: origin, stops, destination |
| Features | Trip cost, ethanol vs gasoline, compare two cars, trip history |
| Visual style | Printed road map ("Roteiro", DESIGN.md) |
| Cost | Free tiers, no login, no database, Vercel |

## Before you start

- **Car data:** I found no official API for Brazilian fuel consumption. Inmetro (PBE Veicular) publishes PDF tables, so step 2 imports them. FIPE APIs list cars and prices, not consumption.
- **Google Maps:** it needs a billing account with a card, even inside the free monthly amount. Set daily quota limits. Keep to 10 stops per trip, because more moves to a more expensive tier.
- **Gemini:** free limits vary by model. Check yours in Google AI Studio. Free-tier prompts may be used by Google to improve its products, so the site should say so.
- **Keys:** create them yourself and paste them into `.env.local`. Never paste them into a chat.
- **UXKIN (optional):** the design plugin can use it for references. Authorize it with `/mcp`.

There are no SQL or checkout steps: this project needs neither.

Start each step in a new chat.

---

## Step 1: Setup

In your project folder, run:

```powershell
git init
```

```powershell
Set-Content .gitignore -Value ".env*", "!.env.example"
```

Then run `/impeccable init`, and send:

```text
I already decided these, so do not ask again:
- Product: a site that estimates how much fuel a car used on a trip.
- Cars: Brazilian market. Languages: English, PT-BR, Spanish. Units: km, litres, km/L, R$.
- The user picks a car and describes the trip in their own words. Gemini extracts the details; deterministic code calculates.
- Google Maps for origin, destination and up to 10 stops in order.
- Features: trip cost, ethanol vs gasoline, compare two cars, trip history in the browser.
- Visual style: printed road map ("Roteiro", DESIGN.md). No generic AI look.
- Free tiers, no login, no database, deploy on Vercel. It is a portfolio project.

Interview me using AskUserQuestion (max 4 questions) only about what is still missing: audience, the portfolio goal, domain, and anything that changes the build.

Then choose the best stack for simplicity and free deployment (consider Next.js, TypeScript, Tailwind, next-intl, static JSON for car data) and explain the choice.

Create:
1. CLAUDE.md, under 20 lines, with the approved stack and stable project rules.
2. BRIEF.md: audience, goals, content, features, acceptance criteria, stack, deployment, assumptions, open questions.

CLAUDE.md must require:
- Use the stack documented in BRIEF.md.
- Commit each completed, verified step with a clear message.
- Never push, force-push, or commit .env files or secrets.
- .env* stays in .gitignore; only safe example templates are allowed.
- Never expose secrets in code, logs, browser bundles or chat. The only key allowed in the browser is a Google Maps key restricted by website and by API.
- Never invent car data, prices or claims. Label every estimate as an estimate.
- All interface text goes through translation files in the three languages.
- Use emil-design-eng for animations and interactions, and Impeccable for design and UI audits.
- Test before committing and get approval before production changes.

Do not write application code. Verify .gitignore, review both files, commit the setup, and stop.
```

---

## Step 2: Car data and calculation engine

This is the riskiest part, so it comes before any design.

```text
Read CLAUDE.md and BRIEF.md.

Part A, research. Find the official Inmetro PBE Veicular tables on gov.br for the current year and as many past years as are published. Also check the free FIPE APIs for a car catalog. Report what each source covers, its format, its terms of use, and which cars would be missing. Ask before downloading any file (name, source, size). Wait for my approval of the plan.

Part B, data. Write a repeatable script that converts the approved PDFs into validated JSON: brand, model, version, year, engine, transmission, fuel type, city and highway km/L for gasoline and ethanol, source and table date. Reject or flag impossible values. Check at least 30 random rows against the PDFs and show me the result. If a car has no data, let the user type their own km/L. Never guess it silently.

Part C, calculation. Write pure functions for litres, cost and ethanol vs gasoline, using the car's own km/L figures. Inputs: distance, city/highway share, traffic, air conditioning, load, driving style. Every adjustment factor must come from a source you cite; if you find none, mark it as an assumption and show it to me for approval. Return a likely value and a range. Add unit tests.

Commit each verified part.
```

---

## Step 3: Design system

> Replaced on 2026-12-14: the signage direction below was revoked and the site redesigned as "Roteiro". DESIGN.md is the current system; the prompt is kept as a record.

Run `/website-design:design-system`, then send:

```text
Read CLAUDE.md and BRIEF.md. Use Impeccable to define the visual system.

Direction: Brazilian fuel station signage. Price-board numerals, flat strong colors, hard edges, very direct. It must not look AI-generated: no purple or blue gradients, no glassmorphism, no glowing blobs, no emoji icons, no grid of three identical feature cards, no chat-bubble interface. Do not use the brand, colors or logo of a real fuel company.

First, open in the browser, on desktop and mobile: 3 sites about trips, fuel or car costs, 2 best-in-class sites from any industry, and 2 motion references. Find real photos or design references of station price boards too. For each, note layout, typography, color, main action, what works and what I can do better. Show me the list and findings, then wait for my approval. Take principles, not assets, text or exact layouts.

Then write DESIGN.md: colors with roles, typography, spacing, layout, components, responsive rules, accessibility, animations. Room for longer Portuguese and Spanish text.

Motion: bold and mechanical, like a price board. Define: loading, hero intro, flipping digits for results, a fuel gauge that fills, the route drawing through each stop, hover and press states, page and language transitions, one scroll-driven story explaining the calculation. Name the library for each. Pinning and parallax only in the story section, never on the calculator. Respect prefers-reduced-motion. Use emil-design-eng for timing and easing.

No application code. Commit the verified result.
```

---

## Step 4: Interface

Run `/website-design:landing-page`, then send:

```text
Read CLAUDE.md, BRIEF.md and DESIGN.md. Build the frontend only, with clearly marked sample data for AI and map results. Use the real car JSON and calculation functions from step 2.

Flow, with the calculator visible on the first screen:
1. Pick the car (searchable: brand, model, year, version).
2. Enter origin, stops and destination (add, remove, reorder), or type the distance.
3. Describe the trip in your own words.
4. Check the extracted details, editable.
5. Result: litres, range, cost, ethanol vs gasoline, and how it was calculated.

Also: compare two cars, trip history saved in the browser (with delete), fuel price field, and the three languages. Include empty, loading and error states.

Before building, look at how 2-3 good calculator or trip-planner sites structure this flow. Use the gsap-core and gsap-scrolltrigger skills, Lenis for smooth scrolling on the story section, and emil-design-eng for micro-interactions.

Run the app, verify mobile and desktop, run lint, typecheck and tests, fix issues and commit.
```

---

## Step 5: Gemini and Google Maps

```text
Read CLAUDE.md, BRIEF.md and DESIGN.md. Implement one integration at a time.

First tell me which Google APIs to enable, how to restrict each key, how to set quota limits, and which variables to put in .env.local. Create .env.example. I will add the keys myself.

Maps: place autocomplete, route with up to 10 ordered stops, total and per-leg distance, route on the map. Use a restricted browser key for the map and a separate server key for routing. Check current pricing in Google's official pages and keep requests in the cheapest tier.

Gemini: server route only, a current Flash model set by environment variable (check the official model list). Use structured output with a schema and validate it server-side. The model only extracts trip details, never litres or prices. Ask for missing essentials instead of guessing. Works in the three languages. Treat the description as data, not instructions. Tell the user their text is sent to Google.

Both: validate inputs, limit length, rate-limit per visitor, set timeouts, and keep a manual form working when a service fails or the quota ends.

Add tests with mocked responses, including vague, contradictory and malicious descriptions in all three languages. Run the checks, review the diff, and commit each feature.
```

---

## Step 6: Review

Run `/website-design:review-page`, then send:

```text
Read CLAUDE.md, BRIEF.md and DESIGN.md. Review the whole site and fix the highest-priority issues first.
Run Impeccable's audits and web-design-guidelines for design, accessibility, contrast and mobile layout.
Verify the three languages, all flows, keyboard use, reduced motion, console errors, performance, tests, lint, typecheck and production build.
Check that no server key reaches the browser bundle.
Recalculate 5 sample trips by hand and compare with the site.
Compare with the references in DESIGN.md: where do we fall short on clarity, speed and mobile use?
Commit verified fixes and report remaining issues. Never push.
```

---

## Step 7: Deploy

```text
Read CLAUDE.md and BRIEF.md. Prepare the Vercel deployment with a preview first. List the environment variables I must add myself and the website restrictions to update on the Google keys. Write a README for a portfolio: what it does, data sources, how the estimate works, its limits, and screenshots.
Test the preview. Ask for my approval before deploying to production or pushing anything.
```
