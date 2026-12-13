import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { bookings, events, users } from "@/db/schema";
import { hashPassword, signAccessToken } from "@/lib/auth";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as me } from "@/app/api/auth/me/route";
import { GET as list, POST as create } from "@/app/api/events/route";
import { GET as search } from "@/app/api/events/search/route";
import { GET as detail, PUT as edit, DELETE as remove } from "@/app/api/events/[id]/route";
import { POST as book } from "@/app/api/events/[id]/book/route";
import { POST as addSeats } from "@/app/api/events/[id]/add-seats/route";
import { GET as myBookings } from "@/app/api/bookings/me/route";
import { POST as cancel } from "@/app/api/bookings/[id]/cancel/route";
import { GET as stats } from "@/app/api/admin/stats/route";

/**
 * Integration tests invoke real Next.js Route Handlers with real PostgreSQL.
 * All created rows are disposable and removed after each test.
 */
const future = () => new Date(Date.now() + 30 * 86_400_000).toISOString();
const createdUserIds: string[] = [];
const createdEventIds: string[] = [];
let adminToken = "";
let userToken = "";
let adminEmail = "";
let userEmail = "";
let eventId = "";

function req(
  endpoint: string,
  options: { method?: string; token?: string; body?: unknown; cookie?: string } = {}
): NextRequest {
  return new NextRequest(`http://localhost:3000${endpoint}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
}

function routeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(async () => {
  const passwordHash = await hashPassword("IntegrationPass123!");
  adminEmail = `admin-${randomUUID()}@example.invalid`;
  userEmail = `buyer-${randomUUID()}@example.invalid`;
  const [admin, buyer] = await db
    .insert(users)
    .values([
      { name: "Test Admin", email: adminEmail, passwordHash, role: "ADMIN" },
      { name: "Test Buyer", email: userEmail, passwordHash, role: "USER" },
    ])
    .returning();
  createdUserIds.push(admin.id, buyer.id);
  adminToken = await signAccessToken({ ...admin, sessionVersion: admin.sessionVersion });
  userToken = await signAccessToken({ ...buyer, sessionVersion: buyer.sessionVersion });

  const [event] = await db
    .insert(events)
    .values({
      eventCode: `API-${randomUUID().slice(0, 16).toUpperCase()}`,
      name: "Integration API concert",
      venue: "API Test Hall",
      category: "concert",
      eventDate: new Date(future()),
      ticketPriceCents: 2500,
      totalSeats: 5,
      seatsAvailable: 5,
    })
    .returning();
  eventId = event.id;
  createdEventIds.push(event.id);
});

afterEach(async () => {
  for (const id of createdEventIds) {
    await db.delete(bookings).where(eq(bookings.eventId, id));
    await db.delete(events).where(eq(events.id, id));
  }
  for (const id of createdUserIds) {
    await db.delete(users).where(eq(users.id, id));
  }
  createdEventIds.length = 0;
  createdUserIds.length = 0;
});

describe("REST auth and role guards", () => {
  it("registers USERs, refuses duplicate emails, and logs in via cookie or bearer", async () => {
    const email = `registered-${randomUUID()}@example.invalid`;
    const registration = await register(req("/api/auth/register", {
      method: "POST",
      body: { name: "Registered Buyer", email, password: "NewPassword123!", role: "ADMIN" },
    }));
    expect(registration.status).toBe(201);
    const created = await registration.json();
    createdUserIds.push(created.user.id);
    expect(created.user.role).toBe("USER");
    expect(registration.headers.get("set-cookie")).toContain("HttpOnly");

    const duplicate = await register(req("/api/auth/register", {
      method: "POST",
      body: { name: "Registered Buyer", email, password: "NewPassword123!" },
    }));
    expect(duplicate.status).toBe(409);

    const invalid = await login(req("/api/auth/login", {
      method: "POST",
      body: { email, password: "wrong-password" },
    }));
    expect(invalid.status).toBe(401);

    const signedIn = await login(req("/api/auth/login", {
      method: "POST",
      body: { email, password: "NewPassword123!" },
    }));
    expect(signedIn.status).toBe(200);
    const { token } = await signedIn.json();
    expect((await me(req("/api/auth/me", { token }))).status).toBe(200);
    const cookie = signedIn.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect((await list(req("/api/events", { cookie }))).status).toBe(200);
  });

  it("rejects anonymous reads and attendee writes while allowing admin stats", async () => {
    expect((await list(req("/api/events"))).status).toBe(401);
    expect((await search(req("/api/events/search?q=API"))).status).toBe(401);
    expect((await myBookings(req("/api/bookings/me"))).status).toBe(401);
    expect((await detail(req(`/api/events/${eventId}`), routeParams(eventId))).status).toBe(401);
    expect((await stats(req("/api/admin/stats", { token: userToken }))).status).toBe(403);
    expect((await stats(req("/api/admin/stats", { token: adminToken }))).status).toBe(200);

    const payload = {
      eventCode: `NOPE-${randomUUID().slice(0, 10)}`,
      name: "No permissions",
      venue: "API Test Hall",
      category: "concert",
      eventDate: future(),
      ticketPrice: 25,
      seatsAvailable: 5,
    };
    expect((await create(req("/api/events", { method: "POST", token: userToken, body: payload }))).status).toBe(403);
    expect((await edit(req(`/api/events/${eventId}`, { method: "PUT", token: userToken, body: { name: "Wrong" } }), routeParams(eventId))).status).toBe(403);
    expect((await remove(req(`/api/events/${eventId}`, { method: "DELETE", token: userToken }), routeParams(eventId))).status).toBe(403);
    expect((await addSeats(req(`/api/events/${eventId}/add-seats`, { method: "POST", token: userToken, body: { seats: 10 } }), routeParams(eventId))).status).toBe(403);
  });
});

describe("REST events and booking lifecycle", () => {
  it("creates, searches, updates and deletes an unbooked event as admin", async () => {
    const payload = {
      eventCode: `NEW-${randomUUID().slice(0, 16)}`,
      name: "API-created conference",
      venue: "API Test Hall",
      category: "conference",
      eventDate: future(),
      ticketPrice: 75,
      seatsAvailable: 10,
    };
    const created = await create(req("/api/events", { method: "POST", token: adminToken, body: payload }));
    expect(created.status).toBe(201);
    const { event } = await created.json();
    createdEventIds.push(event.id);

    const repeated = await create(req("/api/events", { method: "POST", token: adminToken, body: payload }));
    expect(repeated.status).toBe(409);
    expect((await repeated.json()).error).toMatch(/code/i);

    const results = await search(req("/api/events/search?category=conference&minPrice=50&maxPrice=100", { token: userToken }));
    expect(results.status).toBe(200);
    expect((await results.json()).events.some((found: { id: string }) => found.id === event.id)).toBe(true);
    const updated = await edit(req(`/api/events/${event.id}`, { method: "PUT", token: adminToken, body: { name: "Renamed API conference" } }), routeParams(event.id));
    expect(updated.status).toBe(200);
    expect((await updated.json()).event.seatsAvailable).toBe(10);
    const clash = await edit(req(`/api/events/${event.id}`, { method: "PUT", token: adminToken, body: { eventCode: (await detail(req(`/api/events/${eventId}`, { token: adminToken }), routeParams(eventId)).then((response) => response.json())).event.eventCode } }), routeParams(event.id));
    expect(clash.status).toBe(409);

    const increased = await addSeats(req(`/api/events/${event.id}/add-seats`, { method: "POST", token: adminToken, body: { seats: 3 } }), routeParams(event.id));
    expect(increased.status).toBe(200);
    expect((await increased.json()).event.seatsAvailable).toBe(13);
    expect((await remove(req(`/api/events/${event.id}`, { method: "DELETE", token: adminToken }), routeParams(event.id))).status).toBe(200);
  });

  it("rejects invalid bookings without changing seats, then allows cancellation only once by owner", async () => {
    for (const tickets of [0, -1, 1.5, 6, "2"]) {
      const response = await book(req(`/api/events/${eventId}/book`, { method: "POST", token: userToken, body: { tickets } }), routeParams(eventId));
      expect([400, 409]).toContain(response.status);
    }
    expect((await detail(req(`/api/events/${eventId}`, { token: userToken }), routeParams(eventId)).then((response) => response.json())).event.seatsAvailable).toBe(5);

    const booked = await book(req(`/api/events/${eventId}/book`, { method: "POST", token: userToken, body: { tickets: 2 } }), routeParams(eventId));
    expect(booked.status).toBe(201);
    const confirmation = await booked.json();
    expect(confirmation.booking.totalPriceCents).toBe(5000);
    expect(confirmation.booking.status).toBe("confirmed");
    expect(confirmation.event.seatsAvailable).toBe(3);

    const mine = await myBookings(req("/api/bookings/me", { token: userToken }));
    expect(mine.status).toBe(200);
    expect((await mine.json()).bookings.some((entry: { id: string }) => entry.id === confirmation.booking.id)).toBe(true);
    expect((await remove(req(`/api/events/${eventId}`, { method: "DELETE", token: adminToken }), routeParams(eventId))).status).toBe(409);
    expect((await cancel(req(`/api/bookings/${confirmation.booking.id}/cancel`, { method: "POST", token: adminToken }), routeParams(confirmation.booking.id))).status).toBe(403);
    const cancelled = await cancel(req(`/api/bookings/${confirmation.booking.id}/cancel`, { method: "POST", token: userToken }), routeParams(confirmation.booking.id));
    expect(cancelled.status).toBe(200);
    expect((await cancelled.json()).event.seatsAvailable).toBe(5);
    expect((await cancel(req(`/api/bookings/${confirmation.booking.id}/cancel`, { method: "POST", token: userToken }), routeParams(confirmation.booking.id))).status).toBe(409);
  });

  it("blocks past-event booking and rejects invalid capacity additions", async () => {
    const [past] = await db.insert(events).values({
      eventCode: `ARCHIVE-${randomUUID().slice(0, 10)}`,
      name: "Archived API show",
      venue: "API Test Hall",
      category: "theatre",
      eventDate: new Date("2024-01-01T10:00:00Z"),
      ticketPriceCents: 500,
      seatsAvailable: 5,
      totalSeats: 5,
    }).returning();
    createdEventIds.push(past.id);
    const rejected = await book(req(`/api/events/${past.id}/book`, { method: "POST", token: userToken, body: { tickets: 1 } }), routeParams(past.id));
    expect(rejected.status).toBe(400);
    expect((await detail(req(`/api/events/${past.id}`, { token: userToken }), routeParams(past.id)).then((response) => response.json())).event.seatsAvailable).toBe(5);
    expect((await addSeats(req(`/api/events/${eventId}/add-seats`, { method: "POST", token: adminToken, body: { seats: 0 } }), routeParams(eventId))).status).toBe(400);
  });

  it("supports partial cancellation of 1 ticket from a 3-ticket booking, then full cancellation of the remainder", async () => {
    const booked = await book(
      req(`/api/events/${eventId}/book`, { method: "POST", token: userToken, body: { tickets: 3 } }),
      routeParams(eventId)
    );
    expect(booked.status).toBe(201);
    const created = await booked.json();
    expect(created.event.seatsAvailable).toBe(2);

    const overCancel = await cancel(
      req(`/api/bookings/${created.booking.id}/cancel`, { method: "POST", token: userToken, body: { tickets: 4 } }),
      routeParams(created.booking.id)
    );
    expect(overCancel.status).toBe(409);

    const partial = await cancel(
      req(`/api/bookings/${created.booking.id}/cancel`, { method: "POST", token: userToken, body: { tickets: 1 } }),
      routeParams(created.booking.id)
    );
    expect(partial.status).toBe(200);
    const partialJson = await partial.json();
    expect(partialJson.isFullCancellation).toBe(false);
    expect(partialJson.restoredSeats).toBe(1);
    expect(partialJson.booking.tickets).toBe(2);
    expect(partialJson.booking.totalPriceCents).toBe(5000);
    expect(partialJson.booking.status).toBe("confirmed");
    expect(partialJson.event.seatsAvailable).toBe(3);

    const full = await cancel(
      req(`/api/bookings/${created.booking.id}/cancel`, { method: "POST", token: userToken }),
      routeParams(created.booking.id)
    );
    expect(full.status).toBe(200);
    const fullJson = await full.json();
    expect(fullJson.isFullCancellation).toBe(true);
    expect(fullJson.booking.status).toBe("cancelled");
    expect(fullJson.event.seatsAvailable).toBe(5);
  });
});
