# Google setup: APIs, keys, quotas

Read on 2026-12-14 from Google's official pages (linked below). Prices are USD list prices per 1,000 billable events; check the pages again before going live, because Google changes them.

The app uses three keys:

| Variable | Where it runs | What it calls |
|---|---|---|
| `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` | Browser (public by design) | Maps JavaScript API, Places API (New) |
| `GOOGLE_ROUTES_SERVER_KEY` | Server only | Routes API |
| `GEMINI_API_KEY` | Server only | Gemini API |

Only the first one ever reaches the browser. The other two are read in `src/lib/server/*` files that import `server-only`, so a build fails if a client component imports them.

## 1. Google Cloud project for Maps

1. In [Google Cloud console](https://console.cloud.google.com/), create a project (e.g. `fuel-estimator`).
2. Link a billing account. Maps Platform needs one, even inside the free monthly usage.
3. **APIs & Services → Library**, enable exactly these three:
   - **Maps JavaScript API** (the map)
   - **Places API (New)** (place autocomplete inside the Maps JavaScript API)
   - **Routes API** (distances and the route line)

   Do not enable the legacy "Directions API", "Distance Matrix API" or "Places API" (without "New"): the app does not use them.

### Browser key

**APIs & Services → Credentials → Create credentials → API key.** Name it `browser-maps`. Then **Edit API key**:

- **Application restrictions → Websites.** Add:
  - `http://localhost:3000/*`
  - `https://YOUR-DOMAIN/*` and `https://www.YOUR-DOMAIN/*` (once the domain is decided)
  - `https://YOUR-PROJECT-*.vercel.app/*` for Vercel preview URLs (use your project's actual preview pattern)
- **API restrictions → Restrict key**, tick only **Maps JavaScript API** and **Places API (New)**.

Put it in `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`.

### Map ID (optional, free)

**Google Maps Platform → Map management → Create Map ID**, type JavaScript, vector. Put it in `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`. Numbered stop markers need a Map ID; without one the app uses Google's `DEMO_MAP_ID`, which is fine for local work.

### Server key

Create a second API key, `server-routes`:

- **Application restrictions → None.** Vercel functions have no fixed IP address, so an IP restriction would block them. The key is protected by staying on the server, by the API restriction, and by the quotas below.
- **API restrictions → Restrict key**, tick only **Routes API**.

Put it in `GOOGLE_ROUTES_SERVER_KEY`. Never give it a `NEXT_PUBLIC_` prefix.

### What each request costs, and how the app stays in the cheapest tier

From [Maps Platform pricing](https://developers.google.com/maps/billing-and-pricing/pricing), [Routes usage and billing](https://developers.google.com/maps/documentation/routes/usage-and-billing) and [Places session pricing](https://developers.google.com/maps/documentation/places/web-service/session-pricing):

| SKU | Free per month | Then, first tier | When the app triggers it |
|---|---|---|---|
| Dynamic Maps (Essentials) | 10,000 | $7.00 | Each map load. The map loads only after a route is found, not on page load. |
| Autocomplete Requests (Essentials) | 10,000 | $2.83 | Each suggestion request. Sent 350 ms after typing stops, from the 3rd character. |
| Routes: Compute Routes Essentials | 10,000 | $5.00 | Each "Find route". |
| Routes: Compute Routes Pro | 5,000 | $10.00 | **Never.** Triggered by more than 10 stops, traffic-aware routing, or waypoint optimisation. |
| Place Details (any tier) | — | from $5.00 | **Never.** The app sends the selected place ID straight to the Routes API instead. |

Rules the code follows to stay in Essentials:

- At most **10 intermediate stops** (11 or more moves Compute Routes to Pro). Enforced in the form and again on the server.
- `routingPreference: TRAFFIC_UNAWARE` (traffic-aware routing is Pro). Fine here: fuel use depends on distance, not on today's traffic.
- No `optimizeWaypointOrder`, no tolls, no two-wheeler routing, no traffic on polylines (all Pro or Enterprise).
- A narrow response field mask: route and leg distances, the encoded polyline and leg end points.
- No Place Details call after autocomplete. Google bills a session that ends without Place Details per request, which is cheaper than paying for the details call too.

### Quotas (hard caps, so the bill cannot run away)

**APIs & Services → (the API) → Quotas & System Limits**, select the per-day request row (or per-minute where only that exists), **Edit quota**. Suggested caps, about 1/30 of each free monthly amount:

| API | Cap |
|---|---|
| Maps JavaScript API, map loads | 300 per day |
| Places API (New), autocomplete requests | 300 per day |
| Routes API, Compute Routes requests | 300 per day, and 30 per minute |

When a cap is hit, Google answers with an error and the app shows "type the distance" instead. Also set a **budget alert** (Billing → Budgets & alerts), e.g. US$ 1. Alerts warn; they do not stop spending. The quotas are what stop it.

## 2. Gemini

1. In [Google AI Studio](https://aistudio.google.com/), **Get API key**. Use a project **without billing**, so it stays on the free tier: when the free limit runs out, requests fail and the app falls back to the manual form instead of charging.
2. Restrict the key: in Google Cloud console, open the project AI Studio created, **Credentials**, edit the key, **API restrictions → Generative Language API** only. Application restrictions: None (server use).
3. Put it in `GEMINI_API_KEY`.
4. Set `GEMINI_MODEL`. The [models page](https://ai.google.dev/gemini-api/docs/models) lists `gemini-3.8-flash` as the current stable Flash model (also stable: `gemini-3.6-flash`, `gemini-3.5-flash-lite`). Preview models can be shut down at short notice; use a stable id. The page describes 3.8 Flash both as "previous-generation" and "most intelligent Flash", so confirm in AI Studio that it is still listed before deploying.

Free-tier limits are per project, not per key, reset at midnight Pacific time, and are shown in [AI Studio → Rate limits](https://aistudio.google.com/rate-limit) rather than in the docs. On the free tier, [Google may use prompts to improve its products](https://ai.google.dev/gemini-api/docs/pricing); the app tells the user so next to the text box.

## 3. `.env.local`

Copy `.env.example` to `.env.local` and fill it in:

```
NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY=...
NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID=
GOOGLE_ROUTES_SERVER_KEY=...
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.8-flash
```

Restart `npm run dev` after editing: `NEXT_PUBLIC_` values are inlined at build time. For Vercel, add the same variables in Project → Settings → Environment Variables (that is a production setting change, so it waits for approval).

## 4. What the app does on its side

- Per-visitor rate limit on `/api/route` and `/api/extract` (in memory, per server instance; best effort, the Google quotas are the hard stop).
- Input validation and length limits on both routes; timeouts of 8 s (Routes) and 15 s (Gemini).
- Any failure (no key, quota hit, timeout, bad answer) returns a short error code, never the upstream message, and the form keeps working by hand.
