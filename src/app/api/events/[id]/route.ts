import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import {
  deleteEvent,
  getEventById,
  updateEvent,
} from "@/lib/services/events-service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/events/:id (Protected)
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    await requireAuth(req);
    const { id } = await context.params;
    const event = await getEventById(id);
    return NextResponse.json({ event }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * PUT /api/events/:id (Protected — Admin only)
 */
export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(req);
    const { id } = await context.params;
    const raw = await parseJsonBody(req);

    const updated = await updateEvent(id, raw);
    return NextResponse.json(
      {
        message: "Event updated successfully.",
        event: updated,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * DELETE /api/events/:id (Protected — Admin only)
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(req);
    const { id } = await context.params;
    const result = await deleteEvent(id);
    return NextResponse.json(
      {
        message: `Event '${result.eventCode}' deleted successfully.`,
        ...result,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
