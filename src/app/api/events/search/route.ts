import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { parseEventSearchParams } from "@/lib/domain";
import { handleApiError } from "@/lib/errors";
import { searchEvents } from "@/lib/services/events-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/events/search (Protected)
 * Supports filtering by q, name, venue, category, startDate, endDate, minPrice, maxPrice, sort, includePast.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const filters = parseEventSearchParams(req.nextUrl.searchParams);
    const items = await searchEvents(filters);
    return NextResponse.json(
      { events: items, count: items.length },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
