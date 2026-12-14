import { placeQuerySchema } from "@/lib/maps/route";
import { errorResponse, isCrossSite, okResponse } from "@/lib/server/http";
import { createRateLimiter, visitorId } from "@/lib/server/rate-limit";
import { OrsError, suggestPlaces } from "@/lib/server/ors";

/** 30 lookups a minute and 300 an hour per visitor; the free geocoding limit (3,000/day) is shared. */
const limit = createRateLimiter([
  { limit: 30, ms: 60_000 },
  { limit: 300, ms: 3_600_000 },
]);

/** Place suggestions for the route fields. The openrouteservice key stays on the server. */
export async function GET(request: Request) {
  if (isCrossSite(request.headers)) return errorResponse("invalid", 403);
  const params = new URL(request.url).searchParams;
  const parsed = placeQuerySchema.safeParse({ q: params.get("q") ?? "", locale: params.get("locale") ?? "" });
  if (!parsed.success) return errorResponse("invalid", 400);

  const allowed = limit(visitorId(request.headers));
  if (!allowed.ok) return errorResponse("rate-limited", 429, allowed.retryAfterSeconds);

  try {
    return okResponse({ suggestions: await suggestPlaces(parsed.data) });
  } catch (error) {
    return errorResponse(error instanceof OrsError ? error.code : "unavailable", 503);
  }
}
