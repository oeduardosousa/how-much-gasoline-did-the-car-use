import { routeRequestSchema } from "@/lib/maps/route";
import { errorResponse, isCrossSite, okResponse, readJson } from "@/lib/server/http";
import { createRateLimiter, visitorId } from "@/lib/server/rate-limit";
import { computeRoute, RoutesError } from "@/lib/server/routes-api";

/** 6 routes a minute and 40 an hour per visitor; Google's daily quota is the hard cap. */
const limit = createRateLimiter([
  { limit: 6, ms: 60_000 },
  { limit: 40, ms: 3_600_000 },
]);

/** Distances and the route line for up to 10 stops, from the server-side Routes API key. */
export async function POST(request: Request) {
  if (isCrossSite(request.headers)) return errorResponse("invalid", 403);
  const body = await readJson(request, 4_096);
  const parsed = routeRequestSchema.safeParse(body);
  if (!parsed.success) return errorResponse("invalid", 400);

  const allowed = limit(visitorId(request.headers));
  if (!allowed.ok) return errorResponse("rate-limited", 429, allowed.retryAfterSeconds);

  try {
    return okResponse(await computeRoute(parsed.data));
  } catch (error) {
    const code = error instanceof RoutesError ? error.code : "unavailable";
    return errorResponse(code, code === "not-found" ? 422 : 503);
  }
}
