import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/errors";
import { bookEventTickets } from "@/lib/services/bookings-service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/events/:id/book (Protected)
 * Body: { "tickets": 2 }
 * Atomically decrements seatsAvailable and stores a price-snapshotted booking record.
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const rawBody = await parseJsonBody(req);

    const result = await bookEventTickets({
      eventId: id,
      userId: user.sub,
      rawBody,
    });

    return NextResponse.json(
      {
        message: `Successfully booked ${result.booking.tickets} ticket${result.booking.tickets === 1 ? "" : "s"} for ${result.event.name}.`,
        booking: result.booking,
        event: result.event,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
