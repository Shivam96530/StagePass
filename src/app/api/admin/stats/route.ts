import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { getAdminStats } from "@/lib/services/bookings-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/stats (Protected — Admin only)
 * Aggregated capacity, ticket sales, and revenue metrics for the organizer dashboard.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const stats = await getAdminStats();
    return NextResponse.json({ stats }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
