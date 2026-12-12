import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { ValidationError, handleApiError } from "@/lib/errors";
import { createEvent, listEvents } from "@/lib/services/events-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/events (Protected)
 * Returns all upcoming events by default (pass ?includePast=true for archive view).
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const includePast =
      req.nextUrl.searchParams.get("includePast") === "true";
    const items = await listEvents({ includePast });
    return NextResponse.json(
      { events: items, count: items.length },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * POST /api/events (Protected — Admin only)
 * Creates a new event with a guaranteed unique eventCode.
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    const raw = await req.json().catch(() => {
      throw new ValidationError("Request body must be valid JSON.");
    });

    const created = await createEvent(raw, admin.sub);
    return NextResponse.json(
      {
        message: "Event created successfully.",
        event: created,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
