import { NextResponse, type NextRequest } from "next/server";
import { findCars } from "@/lib/cars/catalogue";
import { SEARCH_LIMITS } from "@/lib/cars/search";

/** Car search. The 6 MB catalogue stays on the server; the browser gets at most 30 rows. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  if (q.length > SEARCH_LIMITS.maxQueryLength) {
    return NextResponse.json({ error: "query-too-long" }, { status: 400 });
  }
  return NextResponse.json({ cars: findCars(q) });
}
