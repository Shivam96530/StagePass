import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { cancelUserBooking } from "@/lib/services/bookings-service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/bookings/:id/cancel (Protected — Owner only, prior to event start)
 * Marks the booking as cancelled and atomically returns seats to the event.
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const result = await cancelUserBooking({
      bookingId: id,
      userId: user.sub,
    });

    return NextResponse.json(
      {
        message: `Booking ${result.booking.bookingRef} cancelled. ${result.restoredSeats} seat${result.restoredSeats === 1 ? "" : "s"} returned to inventory.`,
        booking: result.booking,
        event: result.event,
        restoredSeats: result.restoredSeats,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
