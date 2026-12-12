import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db, pool } from "@/db";
import { bookings, events, users } from "@/db/schema";
import { signAccessToken, requireAdmin, requireAuth } from "@/lib/auth";
import { ConflictError, ForbiddenError, UnauthorizedError } from "@/lib/errors";
import {
  deleteEvent,
  getEventById,
  searchEvents,
  updateEvent,
} from "@/lib/services/events-service";
import { bookEventTickets } from "@/lib/services/bookings-service";
import { POST as logout } from "@/app/api/auth/logout/route";

/** Real PostgreSQL integration tests: disposable records, no mocks, no demo changes. */
const tomorrow = () => new Date(Date.now() + 7 * 86_400_000);
let userId = "";
let eventId = "";
let extraEventId = "";

beforeEach(async () => {
  const [user] = await db
    .insert(users)
    .values({
      name: "Integration Test User",
      email: `test-${randomUUID()}@example.invalid`,
      passwordHash: "not-used-in-these-tests",
      role: "USER",
    })
    .returning();
  userId = user.id;
  const [event] = await db
    .insert(events)
    .values({
      eventCode: `TST-${randomUUID().slice(0, 16).toUpperCase()}`,
      name: "Test concert",
      venue: "Test venue",
      category: "concert",
      eventDate: tomorrow(),
      ticketPriceCents: 5000,
      totalSeats: 5,
      seatsAvailable: 5,
    })
    .returning();
  eventId = event.id;
  extraEventId = "";
});

afterEach(async () => {
  if (eventId) await db.delete(bookings).where(eq(bookings.eventId, eventId));
  if (extraEventId) {
    await db.delete(bookings).where(eq(bookings.eventId, extraEventId));
    await db.delete(events).where(eq(events.id, extraEventId));
  }
  if (eventId) await db.delete(events).where(eq(events.id, eventId));
  if (userId) await db.delete(users).where(eq(users.id, userId));
});

async function book(tickets: number) {
  return bookEventTickets({ eventId, userId, rawBody: { tickets } });
}

function authRequest(token: string) {
  return new NextRequest("http://localhost/api/events", {
    headers: { authorization: `Bearer ${token}` },
  });
}

describe("Inventory and booking integrity (real PostgreSQL)", () => {
  it("serializes two buyers for the last seat without overselling", async () => {
    await db.update(events).set({ totalSeats: 1, seatsAvailable: 1 }).where(eq(events.id, eventId));
    const attempts = await Promise.allSettled([book(1), book(1)]);
    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((attempt) => attempt.status === "rejected")).toHaveLength(1);
    expect((await getEventById(eventId)).seatsAvailable).toBe(0);
    const rows = await db.select().from(bookings).where(eq(bookings.eventId, eventId));
    expect(rows).toHaveLength(1);
  });

  it("does not restore stale seats when an admin renames an event during a booking", async () => {
    const client = await pool.connect();
    let transactionOpen = false;
    try {
      await client.query("BEGIN");
      transactionOpen = true;
      await client.query("SELECT id FROM events WHERE id = $1 FOR UPDATE", [eventId]);
      await client.query("UPDATE events SET seats_available = 3 WHERE id = $1", [eventId]);
      await client.query(
        "INSERT INTO bookings (booking_ref, user_id, event_id, tickets, unit_price_cents, total_price_cents, status) VALUES ($1, $2, $3, 2, 5000, 10000, 'confirmed')",
        [`SP-TST-${randomUUID().slice(0, 8)}`, userId, eventId]
      );
      const editing = updateEvent(eventId, { name: "Renamed concert" });
      // The old implementation reads 5 outside a transaction then waits to write.
      // The corrected implementation blocks on the event row before reading.
      await new Promise((resolve) => setTimeout(resolve, 120));
      await client.query("COMMIT");
      transactionOpen = false;
      await editing;
      const after = await getEventById(eventId);
      expect(after.name).toBe("Renamed concert");
      expect(after.seatsAvailable).toBe(3);
      expect(after.totalSeats).toBe(5);
    } finally {
      if (transactionOpen) await client.query("ROLLBACK").catch(() => {});
      client.release();
    }
  });

  it("preserves sold seats when an admin explicitly changes available capacity", async () => {
    await book(2);
    const updated = await updateEvent(eventId, { seatsAvailable: 5 });
    const [confirmed] = await db.select({ reserved: sql<number>`sum(${bookings.tickets})::int` })
      .from(bookings)
      .where(eq(bookings.eventId, eventId));
    expect(updated.totalSeats - updated.seatsAvailable).toBe(confirmed.reserved);
    expect(updated.seatsAvailable).toBeLessThanOrEqual(updated.totalSeats);
  });

  it("rejects deleting any event with booking history", async () => {
    await book(2);
    await expect(deleteEvent(eventId)).rejects.toThrow(ConflictError);
    expect((await getEventById(eventId)).id).toBe(eventId);
    const rows = await db.select().from(bookings).where(eq(bookings.eventId, eventId));
    expect(rows).toHaveLength(1);
  });

  it("still allows deleting an event that was never booked", async () => {
    const deleted = await deleteEvent(eventId);
    expect(deleted.eventCode).toMatch(/^TST-/);
    await expect(getEventById(eventId)).rejects.toThrow();
  });

  it("treats percent and underscore as literal search characters", async () => {
    const [literal] = await db.insert(events).values({
      eventCode: `LITERAL-${randomUUID().slice(0, 12).toUpperCase()}`,
      name: "100% Live_Concert",
      venue: "Search Test Venue",
      category: "concert",
      eventDate: tomorrow(),
      ticketPriceCents: 5000,
      totalSeats: 5,
      seatsAvailable: 5,
    }).returning();
    extraEventId = literal.id;

    const byPercent = await searchEvents({ q: "%", includePast: false, sort: "date_asc" });
    const byUnderscore = await searchEvents({ q: "_", includePast: false, sort: "date_asc" });
    expect(byPercent.some((event) => event.id === literal.id)).toBe(true);
    expect(byUnderscore.some((event) => event.id === literal.id)).toBe(true);
    expect(byPercent.some((event) => event.id === eventId)).toBe(false);
    expect(byUnderscore.some((event) => event.id === eventId)).toBe(false);
  });

  it("never includes past events in default search, even with an older start date", async () => {
    const [past] = await db.insert(events).values({
      eventCode: `PAST-${randomUUID().slice(0, 16).toUpperCase()}`,
      name: "Past integration test concert",
      venue: "Test venue",
      category: "concert",
      eventDate: new Date("2024-01-01T10:00:00.000Z"),
      ticketPriceCents: 5000,
      totalSeats: 5,
      seatsAvailable: 5,
    }).returning();
    extraEventId = past.id;

    const result = await searchEvents({
      includePast: false,
      startDate: new Date("2020-01-01T00:00:00.000Z"),
      sort: "date_asc",
    });
    expect(result.some((event) => event.id === past.id)).toBe(false);
  });

  it("rejects a database update that makes seats exceed total capacity", async () => {
    await expect(db.update(events).set({ totalSeats: 5, seatsAvailable: 6 }).where(eq(events.id, eventId)))
      .rejects.toThrow();
  });

  it("rejects a booking record with inconsistent total price", async () => {
    await expect(db.insert(bookings).values({
      bookingRef: `SP-TST-${randomUUID().slice(0, 8)}`,
      userId,
      eventId,
      tickets: 2,
      unitPriceCents: 5000,
      totalPriceCents: 1,
      status: "confirmed",
    })).rejects.toThrow();
  });
});

describe("Current identity and revocation (real PostgreSQL)", () => {
  it("rejects a token claiming ADMIN when the account currently has USER role", async () => {
    const token = await signAccessToken({
      id: userId,
      email: "test@example.invalid",
      name: "Test",
      role: "ADMIN",
    });
    await expect(requireAdmin(authRequest(token))).rejects.toThrow(ForbiddenError);
  });

  it("rejects a signed token for an account deleted from the database", async () => {
    const token = await signAccessToken({
      id: userId,
      email: "test@example.invalid",
      name: "Test",
      role: "USER",
    });
    await db.delete(users).where(eq(users.id, userId));
    await expect(requireAuth(authRequest(token))).rejects.toThrow(UnauthorizedError);
  });

  it("invalidates an authenticated token when its owner signs out", async () => {
    const token = await signAccessToken({
      id: userId,
      email: "test@example.invalid",
      name: "Test",
      role: "USER",
    });
    const logoutHandler = logout as unknown as (req: NextRequest) => Promise<Response>;
    const response = await logoutHandler(authRequest(token));
    expect(response.status).toBe(200);
    await expect(requireAuth(authRequest(token))).rejects.toThrow(UnauthorizedError);
  });
});
