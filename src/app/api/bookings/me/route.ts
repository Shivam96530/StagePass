import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { getBookingsForUser } from "@/lib/services/bookings-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/bookings/me (Protected)
 * Returns the authenticated user's bookings sorted most recent first.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const items = await getBookingsForUser(user.sub);
    return NextResponse.json(
      { bookings: items, count: items.length },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
