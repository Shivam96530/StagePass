import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookings, events, type EventRecord } from "@/db/schema";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  bookTicketsSchema,
  cancelTicketsSchema,
  centsToDollars,
  evaluateBookingEligibility,
  evaluateCancellationEligibility,
  generateBookingRef,
  isUuid,
  serializeBooking,
  serializeEvent,
} from "@/lib/domain";
import type { AdminStatsDTO, BookingDTO, EventDTO } from "@/lib/types";

/**
 * Books tickets inside an ACID PostgreSQL transaction with row-level locking
 * (`FOR UPDATE`) so concurrent buyers can never oversell seat inventory.
 */
export async function bookEventTickets(params: {
  eventId: string;
  userId: string;
  rawBody: unknown;
}): Promise<{ booking: BookingDTO; event: EventDTO }> {
  if (!isUuid(params.eventId)) {
    throw new NotFoundError("Event not found.");
  }

  if (
    !params.rawBody ||
    typeof params.rawBody !== "object" ||
    Array.isArray(params.rawBody)
  ) {
    throw new ValidationError("Request body must be a JSON object.");
  }

  const { tickets } = bookTicketsSchema.parse(params.rawBody);

  return db.transaction(async (tx) => {
    // Lock target event row for the duration of this transaction
    const [lockedEvent] = await tx
      .select()
      .from(events)
      .where(eq(events.id, params.eventId))
      .for("update");

    if (!lockedEvent) {
      throw new NotFoundError("Event not found.");
    }

    const now = new Date();
    const { unitPriceCents, totalPriceCents, remainingSeats } =
      evaluateBookingEligibility({
        eventDate: lockedEvent.eventDate,
        seatsAvailable: lockedEvent.seatsAvailable,
        unitPriceCents: lockedEvent.ticketPriceCents,
        requestedTickets: tickets,
        now,
      });

    const [updatedEvent] = await tx
      .update(events)
      .set({
        seatsAvailable: remainingSeats,
        updatedAt: now,
      })
      .where(eq(events.id, lockedEvent.id))
      .returning();

    const [createdBooking] = await tx
      .insert(bookings)
      .values({
        bookingRef: generateBookingRef(now),
        userId: params.userId,
        eventId: lockedEvent.id,
        tickets,
        unitPriceCents,
        totalPriceCents,
        status: "confirmed",
        bookedAt: now,
      })
      .returning();

    return {
      booking: serializeBooking(createdBooking, updatedEvent, now),
      event: serializeEvent(updatedEvent, now),
    };
  });
}

export async function getBookingsForUser(
  userId: string
): Promise<BookingDTO[]> {
  const now = new Date();
  const rows = await db
    .select({
      booking: bookings,
      event: events,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .where(eq(bookings.userId, userId))
    .orderBy(desc(bookings.bookedAt));

  return rows.map((row) => serializeBooking(row.booking, row.event, now));
}

/**
 * Cancels an owned booking (all tickets by default, or an optional partial
 * ticket count) before the event starts inside an ACID transaction with
 * `FOR UPDATE` row locking to prevent double-cancellations and lost updates.
 */
export async function cancelUserBooking(params: {
  bookingId: string;
  userId: string;
  rawBody?: unknown;
}): Promise<{
  booking: BookingDTO;
  event: EventDTO;
  restoredSeats: number;
  isFullCancellation: boolean;
}> {
  if (!isUuid(params.bookingId)) {
    throw new NotFoundError("Booking not found.");
  }

  let requestedTickets: number | undefined;
  if (params.rawBody !== undefined) {
    if (
      !params.rawBody ||
      typeof params.rawBody !== "object" ||
      Array.isArray(params.rawBody)
    ) {
      throw new ValidationError("Request body must be a JSON object.");
    }
    requestedTickets = cancelTicketsSchema.parse(params.rawBody).tickets;
  }

  return db.transaction(async (tx) => {
    const [lockedBooking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, params.bookingId))
      .for("update");

    if (!lockedBooking) {
      throw new NotFoundError("Booking not found.");
    }

    const [lockedEvent] = await tx
      .select()
      .from(events)
      .where(eq(events.id, lockedBooking.eventId))
      .for("update");

    if (!lockedEvent) {
      throw new NotFoundError("Associated event not found.");
    }

    const now = new Date();
    const { restoredSeats, remainingTickets, isFullCancellation } =
      evaluateCancellationEligibility({
        bookingUserId: lockedBooking.userId,
        requestingUserId: params.userId,
        status: lockedBooking.status,
        eventDate: lockedEvent.eventDate,
        tickets: lockedBooking.tickets,
        requestedTickets,
        now,
      });

    const [updatedBooking] = await tx
      .update(bookings)
      .set(
        isFullCancellation
          ? {
              status: "cancelled",
              cancelledAt: now,
            }
          : {
              tickets: remainingTickets,
              totalPriceCents: lockedBooking.unitPriceCents * remainingTickets,
            }
      )
      .where(eq(bookings.id, lockedBooking.id))
      .returning();

    const [updatedEvent]: EventRecord[] = await tx
      .update(events)
      .set({
        seatsAvailable: sql`${events.seatsAvailable} + ${restoredSeats}`,
        updatedAt: now,
      })
      .where(eq(events.id, lockedEvent.id))
      .returning();

    return {
      booking: serializeBooking(updatedBooking, updatedEvent, now),
      event: serializeEvent(updatedEvent, now),
      restoredSeats,
      isFullCancellation,
    };
  });
}

export async function getAdminStats(): Promise<AdminStatsDTO> {
  const now = new Date();
  const [[eventAgg], [bookingAgg]] = await Promise.all([
    db
      .select({
        totalEvents: sql<number>`count(*)::int`,
        upcomingEvents: sql<number>`coalesce(sum(case when ${events.eventDate} > ${now} then 1 else 0 end), 0)::int`,
        soldOutEvents: sql<number>`coalesce(sum(case when ${events.eventDate} > ${now} and ${events.seatsAvailable} <= 0 then 1 else 0 end), 0)::int`,
        totalSeatsRemaining: sql<number>`coalesce(sum(case when ${events.eventDate} > ${now} then ${events.seatsAvailable} else 0 end), 0)::int`,
      })
      .from(events),
    db
      .select({
        confirmedBookings: sql<number>`coalesce(sum(case when ${bookings.status} = 'confirmed' then 1 else 0 end), 0)::int`,
        cancelledBookings: sql<number>`coalesce(sum(case when ${bookings.status} = 'cancelled' then 1 else 0 end), 0)::int`,
        totalTicketsSold: sql<number>`coalesce(sum(case when ${bookings.status} = 'confirmed' then ${bookings.tickets} else 0 end), 0)::int`,
        grossRevenueCents: sql<number>`coalesce(sum(case when ${bookings.status} = 'confirmed' then ${bookings.totalPriceCents} else 0 end), 0)::int`,
      })
      .from(bookings),
  ]);

  return {
    totalEvents: eventAgg?.totalEvents ?? 0,
    upcomingEvents: eventAgg?.upcomingEvents ?? 0,
    soldOutEvents: eventAgg?.soldOutEvents ?? 0,
    totalSeatsRemaining: eventAgg?.totalSeatsRemaining ?? 0,
    totalTicketsSold: bookingAgg?.totalTicketsSold ?? 0,
    confirmedBookings: bookingAgg?.confirmedBookings ?? 0,
    cancelledBookings: bookingAgg?.cancelledBookings ?? 0,
    grossRevenue: centsToDollars(bookingAgg?.grossRevenueCents ?? 0),
  };
}
