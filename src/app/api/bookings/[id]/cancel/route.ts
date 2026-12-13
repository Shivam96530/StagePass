import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { ValidationError, handleApiError } from "@/lib/errors";
import { cancelUserBooking } from "@/lib/services/bookings-service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/bookings/:id/cancel (Protected — Owner only, prior to event start)
 * Cancels the booking (or an optional `{ "tickets": N }` subset) and
 * atomically returns those seats to the event.
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const rawText = await req.text();
    let rawBody: unknown;
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        throw new ValidationError("Request body must be valid JSON.");
      }
    }

    const result = await cancelUserBooking({
      bookingId: id,
      userId: user.sub,
      rawBody,
    });

    const seatLabel = `${result.restoredSeats} seat${result.restoredSeats === 1 ? "" : "s"}`;
    const message = result.isFullCancellation
      ? `Booking ${result.booking.bookingRef} cancelled. ${seatLabel} returned to inventory.`
      : `Cancelled ${result.restoredSeats} ticket${result.restoredSeats === 1 ? "" : "s"} on ${result.booking.bookingRef}. ${result.booking.tickets} ticket${result.booking.tickets === 1 ? "" : "s"} remain confirmed; ${seatLabel} returned to inventory.`;

    return NextResponse.json(
      {
        message,
        booking: result.booking,
        event: result.event,
        restoredSeats: result.restoredSeats,
        isFullCancellation: result.isFullCancellation,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
