import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ValidationError, handleApiError } from "@/lib/errors";
import { addSeatsToEvent } from "@/lib/services/events-service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/events/:id/add-seats (Protected — Admin only)
 * Body: { "seats": 50 }
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(req);
    const { id } = await context.params;
    const rawBody = await req.json().catch(() => {
      throw new ValidationError("Request body must be valid JSON.");
    });

    const result = await addSeatsToEvent(id, rawBody);
    return NextResponse.json(
      {
        message: `Added ${result.addedSeats} seat${result.addedSeats === 1 ? "" : "s"} to ${result.event.name}.`,
        event: result.event,
        addedSeats: result.addedSeats,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
