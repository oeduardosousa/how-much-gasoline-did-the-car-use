/** Small helpers shared by the API routes that call Google. */
import "server-only";

/** Rejects cross-site browser calls (best effort: non-browser clients do not send the header). */
export function isCrossSite(headers: Headers): boolean {
  return headers.get("sec-fetch-site") === "cross-site";
}

/** Reads a JSON body, refusing anything over `maxBytes` before parsing it. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown | undefined> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return undefined;
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return undefined;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Error answers carry a short code only, never an upstream message. */
export function errorResponse(code: string, status: number, retryAfterSeconds?: number): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfterSeconds) headers["Retry-After"] = String(retryAfterSeconds);
  return Response.json({ error: code }, { status, headers });
}

export function okResponse(body: unknown): Response {
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
