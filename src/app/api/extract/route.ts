import { extractRequestSchema } from "@/lib/trip/extract";
import { extractTrip, GeminiError } from "@/lib/server/gemini";
import { errorResponse, isCrossSite, okResponse, readJson } from "@/lib/server/http";
import { createRateLimiter, visitorId } from "@/lib/server/rate-limit";

/** 5 reads a minute and 30 an hour per visitor; the Gemini free tier is shared by everyone. */
const limit = createRateLimiter([
  { limit: 5, ms: 60_000 },
  { limit: 30, ms: 3_600_000 },
]);

/** Reads trip details from the visitor's description with Gemini. Never returns litres or prices. */
export async function POST(request: Request) {
  if (isCrossSite(request.headers)) return errorResponse("invalid", 403);
  const body = await readJson(request, 8_192);
  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) return errorResponse("invalid", 400);

  const allowed = limit(visitorId(request.headers));
  if (!allowed.ok) return errorResponse("rate-limited", 429, allowed.retryAfterSeconds);

  try {
    return okResponse(await extractTrip(parsed.data));
  } catch (error) {
    return errorResponse(error instanceof GeminiError ? error.code : "unavailable", 503);
  }
}
