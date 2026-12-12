import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { bookings, events } from "@/db/schema";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  addSeatsSchema,
  createEventSchema,
  dollarsToCents,
  isUuid,
  normalizeEventPayload,
  serializeEvent,
  updateEventSchema,
  type EventSearchFilters,
} from "@/lib/domain";
import type { EventDTO } from "@/lib/types";

/** `%` and `_` are SQL wildcards, not literal text, unless escaped. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const error = err as { code?: string; cause?: { code?: string } };
  return error.code === "23505" || error.cause?.code === "23505";
}

export async function listEvents(options?: {
  includePast?: boolean;
}): Promise<EventDTO[]> {
  const now = new Date();
  const rows = await db
    .select()
    .from(events)
    .where(options?.includePast ? undefined : gt(events.eventDate, now))
    .orderBy(asc(events.eventDate), asc(events.name));
  return rows.map((row) => serializeEvent(row, now));
}

export async function searchEvents(
  filters: EventSearchFilters
): Promise<EventDTO[]> {
  const now = new Date();
  const conditions: SQL[] = [];

  // Date ranges narrow the upcoming set; they must never remove this guard.
  if (!filters.includePast) conditions.push(gt(events.eventDate, now));

  if (filters.q) {
    const pattern = `%${escapeLike(filters.q)}%`;
    const keywordCond = or(
      ilike(events.name, pattern),
      ilike(events.venue, pattern),
      ilike(events.city, pattern),
      ilike(events.eventCode, pattern),
      ilike(events.description, pattern)
    );
    if (keywordCond) conditions.push(keywordCond);
  }
  if (filters.name) {
    conditions.push(ilike(events.name, `%${escapeLike(filters.name)}%`));
  }
  if (filters.venue) {
    const pattern = `%${escapeLike(filters.venue)}%`;
    const venueCond = or(
      ilike(events.venue, pattern),
      ilike(events.city, pattern)
    );
    if (venueCond) conditions.push(venueCond);
  }
  if (filters.category) conditions.push(eq(events.category, filters.category));
  if (filters.startDate) conditions.push(gte(events.eventDate, filters.startDate));
  if (filters.endDate) conditions.push(lte(events.eventDate, filters.endDate));
  if (filters.minPriceCents !== undefined) {
    conditions.push(gte(events.ticketPriceCents, filters.minPriceCents));
  }
  if (filters.maxPriceCents !== undefined) {
    conditions.push(lte(events.ticketPriceCents, filters.maxPriceCents));
  }

  const orderByClause = (() => {
    switch (filters.sort) {
      case "date_desc":
        return [desc(events.eventDate), asc(events.name)];
      case "price_asc":
        return [asc(events.ticketPriceCents), asc(events.eventDate)];
      case "price_desc":
        return [desc(events.ticketPriceCents), asc(events.eventDate)];
      case "seats_desc":
        return [desc(events.seatsAvailable), asc(events.eventDate)];
      case "date_asc":
      default:
        return [asc(events.eventDate), asc(events.name)];
    }
  })();

  const rows = await db
    .select()
    .from(events)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(...orderByClause);

  return rows.map((row) => serializeEvent(row, now));
}

export async function getEventById(id: string): Promise<EventDTO> {
  if (!isUuid(id)) throw new NotFoundError("Event not found.");
  const [row] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!row) throw new NotFoundError("Event not found.");
  return serializeEvent(row);
}

export async function createEvent(
  rawBody: unknown,
  createdByUserId: string
): Promise<EventDTO> {
  const input = createEventSchema.parse(normalizeEventPayload(rawBody));
  const [existing] = await db
    .select({ id: events.id })
    .from(events)
    .where(eq(events.eventCode, input.eventCode))
    .limit(1);
  if (existing) {
    throw new ConflictError(`Event code '${input.eventCode}' is already in use.`);
  }

  try {
    const [created] = await db
      .insert(events)
      .values({
        eventCode: input.eventCode,
        name: input.name,
        description: input.description,
        venue: input.venue,
        city: input.city,
        category: input.category,
        eventDate: input.eventDate,
        ticketPriceCents: input.ticketPriceCents,
        totalSeats: input.totalSeats,
        seatsAvailable: input.seatsAvailable,
        imageUrl: input.imageUrl,
        featured: input.featured,
        createdBy: createdByUserId,
      })
      .returning();
    return serializeEvent(created);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new ConflictError(`Event code '${input.eventCode}' is already in use.`);
    }
    throw err;
  }
}

/**
 * All event writers use the same event-row lock as bookEventTickets. In
 * particular, a name-only PUT never writes capacity from a stale form snapshot.
 * Explicit seat edits preserve the number of seats already reserved.
 */
export async function updateEvent(
  id: string,
  rawBody: unknown
): Promise<EventDTO> {
  if (!isUuid(id)) throw new NotFoundError("Event not found.");
  const input = updateEventSchema.parse(normalizeEventPayload(rawBody));

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(events)
        .where(eq(events.id, id))
        .for("update");
      if (!existing) throw new NotFoundError("Event not found.");

      if (input.eventCode && input.eventCode !== existing.eventCode) {
        const [duplicate] = await tx
          .select({ id: events.id })
          .from(events)
          .where(and(eq(events.eventCode, input.eventCode), ne(events.id, id)))
          .limit(1);
        if (duplicate) {
          throw new ConflictError(`Event code '${input.eventCode}' is already in use.`);
        }
      }

      const reserved = existing.totalSeats - existing.seatsAvailable;
      const requestedAvailable = input.seatsAvailable;
      const requestedTotal = input.totalSeats;
      let capacityChange: { seatsAvailable: number; totalSeats: number } | null = null;

      if (requestedAvailable !== undefined && requestedTotal !== undefined) {
        if (requestedTotal - requestedAvailable !== reserved) {
          throw new ConflictError(
            `Cannot change seats already reserved (${reserved}). Available seats must equal total seats minus reserved seats.`
          );
        }
        capacityChange = {
          seatsAvailable: requestedAvailable,
          totalSeats: requestedTotal,
        };
      } else if (requestedTotal !== undefined) {
        if (requestedTotal < reserved) {
          throw new ConflictError(`Cannot reduce capacity below ${reserved} reserved seats.`);
        }
        capacityChange = {
          seatsAvailable: requestedTotal - reserved,
          totalSeats: requestedTotal,
        };
      } else if (requestedAvailable !== undefined) {
        const totalSeats = reserved + requestedAvailable;
        if (totalSeats > 1_000_000) {
          throw new ValidationError("Total capacity cannot exceed 1,000,000 seats.");
        }
        capacityChange = { seatsAvailable: requestedAvailable, totalSeats };
      }

      const [updated] = await tx
        .update(events)
        .set({
          ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.venue !== undefined ? { venue: input.venue } : {}),
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
          ...(input.ticketPrice !== undefined
            ? { ticketPriceCents: dollarsToCents(input.ticketPrice) }
            : {}),
          ...(capacityChange ?? {}),
          ...(input.imageUrl !== undefined && input.imageUrl !== ""
            ? { imageUrl: input.imageUrl }
            : {}),
          ...(input.featured !== undefined ? { featured: input.featured } : {}),
          updatedAt: new Date(),
        })
        .where(eq(events.id, id))
        .returning();
      return serializeEvent(updated);
    });
  } catch (err) {
    if (isUniqueViolation(err) && input.eventCode) {
      throw new ConflictError(`Event code '${input.eventCode}' is already in use.`);
    }
    throw err;
  }
}

/** Preserve all booking history: an event with bookings cannot be deleted. */
export async function deleteEvent(id: string): Promise<{
  id: string;
  eventCode: string;
  deletedBookingsCount: number;
}> {
  if (!isUuid(id)) throw new NotFoundError("Event not found.");

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: events.id, eventCode: events.eventCode })
      .from(events)
      .where(eq(events.id, id))
      .for("update");
    if (!existing) throw new NotFoundError("Event not found.");

    const [{ count }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(bookings)
      .where(eq(bookings.eventId, id));
    if (count > 0) {
      throw new ConflictError(
        `Event '${existing.eventCode}' has ${count} booking${count === 1 ? "" : "s"} and cannot be deleted. Booking history must be preserved.`
      );
    }

    await tx.delete(events).where(eq(events.id, id));
    return { id: existing.id, eventCode: existing.eventCode, deletedBookingsCount: 0 };
  });
}

export async function addSeatsToEvent(
  id: string,
  rawBody: unknown
): Promise<{ event: EventDTO; addedSeats: number }> {
  if (!isUuid(id)) throw new NotFoundError("Event not found.");
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    throw new ValidationError("Request body must be a JSON object.");
  }
  const { seats } = addSeatsSchema.parse(rawBody);

  // SQL arithmetic is atomic and uses the event-row lock implicitly.
  const [updated] = await db
    .update(events)
    .set({
      seatsAvailable: sql`${events.seatsAvailable} + ${seats}`,
      totalSeats: sql`${events.totalSeats} + ${seats}`,
      updatedAt: new Date(),
    })
    .where(eq(events.id, id))
    .returning();

  if (!updated) throw new NotFoundError("Event not found.");
  return { event: serializeEvent(updated), addedSeats: seats };
}
