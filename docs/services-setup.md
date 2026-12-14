# Services setup: keys, limits, costs

Rule for this project: **it never costs money.** Every service below is free with no card, and none of them has a paid tier the app could fall into. When a free limit runs out, the service stops answering and the app falls back to typing the distance and filling in the trip details by hand.

Read on 2026-12-14 from the official pages linked below. Check them again before going live.

| Service | Used for | Key | Where the key lives |
|---|---|---|---|
| [openrouteservice](https://openrouteservice.org) (HeiGIT) | Place suggestions, routes, per-leg and total km | `ORS_API_KEY` | Server only |
| [ViaCEP](https://viacep.com.br) | Neighbourhood of Brazilian address suggestions, from the postcode | none | Server only |
| [OpenFreeMap](https://openfreemap.org) + [MapLibre GL JS](https://maplibre.org) | The map on screen | None | — |
| [Gemini](https://ai.google.dev) (Google AI Studio) | Reading trip details from the description | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | Server only |

No key reaches the browser. `npm run check:bundle` (after `npm run build`) proves it.

## 1. openrouteservice (routes and place search)

1. Go to https://account.heigit.org and sign up (email and password; no card).
2. In the dashboard, create a token on the **Standard** plan (0 €).
3. Put it in `ORS_API_KEY`.

Free Standard plan limits, from the [plans page](https://account.heigit.org/info/plans):

| Endpoint | Per day | Per minute | When the app calls it |
|---|---|---|---|
| Directions V2 | 2,000 | 40 | Each "Find route" |
| Geocoding | 3,000 | 100 | Each place suggestion request (350 ms after typing stops, from the 3rd character, cached for an hour), and once per place typed without picking a suggestion |

All plans are free (Standard, Collaborative for non-profits, On-Premise). There is no paid plan, so there is nothing to be billed for. The hosted API also caps a route at 6,000 km and 50 waypoints ([restrictions](https://giscience.github.io/openrouteservice/hosted-api-restrictions)); the app's own limit is 10 stops.

**Attribution** ([terms](https://account.heigit.org/info/tos)): "© openrouteservice by HeiGIT | Data from OpenStreetMap". Results are CC BY-SA 4.0. The app shows this on the map and in the footer.

## 2. Map (no key)

The map uses MapLibre GL JS (open source, BSD-3-Clause) with OpenFreeMap's Positron style. OpenFreeMap's public instance is free, has no limits on map views and needs no key or registration; commercial use is allowed. MapLibre shows the required credit ("OpenFreeMap © OpenMapTiles Data from OpenStreetMap") automatically. The map loads only after a route is found.

## 3. Gemini (trip details)

1. Go to https://aistudio.google.com, **Get API key → Create API key**, in a **new project without billing**. Never link a billing account to it: then the key can only use the free tier, and when the free limit runs out requests fail instead of being charged.
2. Optional: in Google Cloud console, open that project, **Credentials**, edit the key, **API restrictions → Generative Language API** only.
3. Put it in `GEMINI_API_KEY`.
4. `GEMINI_MODEL`: `gemini-3.5-flash-lite`, a stable model on the [models page](https://ai.google.dev/gemini-api/docs/models). Why not the bigger `gemini-3.8-flash`: in the live test on 2026-12-14 its free tier allowed only **20 requests a day** (Google's own quota error), and it was often "high demand" (503) or took over 100 s. Flash-Lite answered every test description correctly in 1–3 s, in all three languages. The task is short field extraction checked by a schema, so the smaller model is enough.

5. `GEMINI_FALLBACK_MODEL` (optional): `gemini-3.1-flash-lite`. Free-tier quotas are counted per model, so a second model keeps working when the first one's quota or capacity runs out. The app gives the main model 7 s, then tries the fallback within the same 15 s limit. Only busy, quota and timeout errors are retried; the fallback's answer goes through the same schema.

Google's docs do not list free-tier numbers per model; the real limits for your project are in [AI Studio → Rate limits](https://aistudio.google.com/rate-limit). Check them there before going live.

Free-tier limits are per project, reset at midnight Pacific time, and are shown in [AI Studio → Rate limits](https://aistudio.google.com/rate-limit). On the free tier, [Google may use prompts to improve its products](https://ai.google.dev/gemini-api/docs/pricing); the app says so next to the text box.

## 4. `.env.local`

Copy the template, then open `.env.local` in the editor and paste each key right after its `=` (no spaces, no quotes):

```powershell
Copy-Item .env.example .env.local
```

```
ORS_API_KEY=...
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODEL=gemini-3.1-flash-lite
```

Restart `npm run dev` after editing. For Vercel, add the same variables in Project → Settings → Environment Variables (a production setting change, so it waits for approval).

## 5. What the app does on its side

- Per-visitor rate limits, in memory per server instance (best effort; the services' own limits are the hard stop):
  - `/api/route`: 6 a minute, 40 an hour
  - `/api/places`: 30 a minute, 300 an hour
  - `/api/extract`: 5 a minute, 30 an hour
- Place labels come back in the visitor's language ("Brasil", "Río de Janeiro", "Brazil").
- Input validation and length limits on every route; timeouts of 8 s per openrouteservice call and 15 s for Gemini.
- Any failure (no key, limit reached, timeout, bad answer) returns a short error code, never the upstream message, and the form keeps working by hand.
