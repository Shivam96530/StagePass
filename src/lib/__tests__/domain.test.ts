import { describe, expect, it } from "vitest";
import {
  addSeatsSchema,
  bookTicketsSchema,
  centsToDollars,
  createEventSchema,
  dollarsToCents,
  evaluateBookingEligibility,
  evaluateCancellationEligibility,
  generateBookingRef,
  isSafeImageUrl,
  normalizeEventCode,
  normalizeEventPayload,
  parseEventSearchParams,
  registerSchema,
  updateEventSchema,
} from "@/lib/domain";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/lib/errors";
import { getSeatFillState } from "@/lib/types";

const NOW = new Date("2026-06-01T12:00:00.000Z");
const FUTURE = new Date("2026-06-15T20:00:00.000Z");
const PAST = new Date("2026-05-20T20:00:00.000Z");

describe("Currency & Event Code Normalization", () => {
  it("normalizes event codes by trimming and uppercasing", () => {
    expect(normalizeEventCode("  con-2026-ab1 ")).toBe("CON-2026-AB1");
  });

  it("converts dollars to integer cents without floating-point drift", () => {
    expect(dollarsToCents(19.99)).toBe(1999);
    expect(dollarsToCents(112.5)).toBe(11250);
    expect(dollarsToCents(0)).toBe(0);
    expect(centsToDollars(11250 * 3)).toBe(337.5);
  });

  it("rejects negative prices in dollarsToCents", () => {
    expect(() => dollarsToCents(-0.01)).toThrow(ValidationError);
    expect(() => dollarsToCents(Number.NaN)).toThrow(ValidationError);
  });

  it("generates prefixed unique-style booking references", () => {
    const refA = generateBookingRef(NOW);
    const refB = generateBookingRef(NOW);
    expect(refA).toMatch(/^SP-2026-[0-9A-F]{6}$/);
    expect(refB).toMatch(/^SP-2026-[0-9A-F]{6}$/);
    expect(refA).not.toBe(refB);
  });

  it("validates safe image URLs only", () => {
    expect(isSafeImageUrl("/images/hero-concert.jpg")).toBe(true);
    expect(isSafeImageUrl("https://images.unsplash.com/photo-1")).toBe(true);
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("/images/../secret.txt")).toBe(false);
  });
});

describe("Auth & Event Payload Validation Schemas", () => {
  it("validates user registration and normalizes email to lowercase", () => {
    const parsed = registerSchema.parse({
      name: "  Jordan Blake  ",
      email: "  Jordan@Example.COM ",
      password: "StrongPassword123!",
    });
    expect(parsed.name).toBe("Jordan Blake");
    expect(parsed.email).toBe("jordan@example.com");
  });

  it("rejects weak registration passwords (< 8 characters)", () => {
    expect(() =>
      registerSchema.parse({
        name: "Jordan Blake",
        email: "jordan@example.com",
        password: "short",
      })
    ).toThrow();
  });

  it("accepts createEvent payload with canonical or alias keys", () => {
    const normalized = normalizeEventPayload({
      code: "thr-2026-099",
      name: "Hamlet Modern",
      venue: "Royal Playhouse",
      category: "Theatre",
      dateTime: "2026-09-10T19:30:00.000Z",
      price: 75.25,
      seats: 120,
    });
    const parsed = createEventSchema.parse(normalized);
    expect(parsed.eventCode).toBe("THR-2026-099");
    expect(parsed.category).toBe("theatre");
    expect(parsed.ticketPriceCents).toBe(7525);
    expect(parsed.seatsAvailable).toBe(120);
    expect(parsed.totalSeats).toBe(120);
    expect(parsed.imageUrl).toBe("/images/event-theatre.jpg");
  });

  it("rejects empty updateEvent payloads", () => {
    expect(() => updateEventSchema.parse({})).toThrow();
  });

  it("rejects invalid event codes with spaces or special characters", () => {
    expect(() =>
      createEventSchema.parse({
        eventCode: "BAD CODE!",
        name: "Test Show",
        venue: "Main Hall",
        category: "concert",
        eventDate: "2026-09-10T19:30:00.000Z",
        ticketPrice: 50,
        seatsAvailable: 100,
      })
    ).toThrow();
  });

  it("strictly requires positive whole integers for bookTickets and addSeats", () => {
    expect(bookTicketsSchema.parse({ tickets: 3 }).tickets).toBe(3);
    expect(addSeatsSchema.parse({ seats: 50 }).seats).toBe(50);

    for (const invalid of [0, -1, 1.5, 2.001, "2", null, undefined, Number.NaN]) {
      expect(() => bookTicketsSchema.parse({ tickets: invalid })).toThrow();
      expect(() => addSeatsSchema.parse({ seats: invalid })).toThrow();
    }
  });
});

describe("Business Rule: Booking Eligibility & Pricing Snapshot", () => {
  it("succeeds for valid ticket quantity on an upcoming event and computes exact total price", () => {
    const result = evaluateBookingEligibility({
      eventDate: FUTURE,
      seatsAvailable: 10,
      unitPriceCents: 11250,
      requestedTickets: 3,
      now: NOW,
    });

    expect(result).toEqual({
      unitPriceCents: 11250,
      totalPriceCents: 33750,
      remainingSeats: 7,
    });
  });

  it("allows booking the exact final remaining seat", () => {
    const result = evaluateBookingEligibility({
      eventDate: FUTURE,
      seatsAvailable: 2,
      unitPriceCents: 5000,
      requestedTickets: 2,
      now: NOW,
    });

    expect(result.remainingSeats).toBe(0);
    expect(result.totalPriceCents).toBe(10000);
  });

  it("rejects zero, negative, or fractional ticket counts with ValidationError", () => {
    for (const qty of [0, -3, 1.5, Number.POSITIVE_INFINITY]) {
      expect(() =>
        evaluateBookingEligibility({
          eventDate: FUTURE,
          seatsAvailable: 20,
          unitPriceCents: 5000,
          requestedTickets: qty,
          now: NOW,
        })
      ).toThrow(ValidationError);
    }
  });

  it("rejects bookings for events that have already started or passed", () => {
    expect(() =>
      evaluateBookingEligibility({
        eventDate: PAST,
        seatsAvailable: 50,
        unitPriceCents: 5000,
        requestedTickets: 1,
        now: NOW,
      })
    ).toThrow(ValidationError);

    expect(() =>
      evaluateBookingEligibility({
        eventDate: NOW,
        seatsAvailable: 50,
        unitPriceCents: 5000,
        requestedTickets: 1,
        now: NOW,
      })
    ).toThrow(ValidationError);
  });

  it("rejects booking on sold-out events with ConflictError", () => {
    expect(() =>
      evaluateBookingEligibility({
        eventDate: FUTURE,
        seatsAvailable: 0,
        unitPriceCents: 5000,
        requestedTickets: 1,
        now: NOW,
      })
    ).toThrow(ConflictError);
  });

  it("rejects booking more tickets than available seats with clear message", () => {
    expect(() =>
      evaluateBookingEligibility({
        eventDate: FUTURE,
        seatsAvailable: 4,
        unitPriceCents: 5000,
        requestedTickets: 5,
        now: NOW,
      })
    ).toThrow("Not enough seats available. Requested 5, but only 4 seats remaining.");
  });
});

describe("Business Rule: Booking Cancellation", () => {
  it("allows the booking owner to cancel a confirmed booking before event start", () => {
    const result = evaluateCancellationEligibility({
      bookingUserId: "user-1",
      requestingUserId: "user-1",
      status: "confirmed",
      eventDate: FUTURE,
      tickets: 4,
      now: NOW,
    });
    expect(result).toEqual({
      restoredSeats: 4,
      remainingTickets: 0,
      isFullCancellation: true,
    });
  });

  it("supports partial cancellation of a subset of held tickets", () => {
    const result = evaluateCancellationEligibility({
      bookingUserId: "user-1",
      requestingUserId: "user-1",
      status: "confirmed",
      eventDate: FUTURE,
      tickets: 3,
      requestedTickets: 1,
      now: NOW,
    });
    expect(result).toEqual({
      restoredSeats: 1,
      remainingTickets: 2,
      isFullCancellation: false,
    });
  });

  it("rejects partial cancellation exceeding held tickets or non-whole counts", () => {
    expect(() =>
      evaluateCancellationEligibility({
        bookingUserId: "user-1",
        requestingUserId: "user-1",
        status: "confirmed",
        eventDate: FUTURE,
        tickets: 3,
        requestedTickets: 4,
        now: NOW,
      })
    ).toThrow(ConflictError);

    expect(() =>
      evaluateCancellationEligibility({
        bookingUserId: "user-1",
        requestingUserId: "user-1",
        status: "confirmed",
        eventDate: FUTURE,
        tickets: 3,
        requestedTickets: 1.5,
        now: NOW,
      })
    ).toThrow(ValidationError);
  });

  it("blocks another user from cancelling someone else's booking (403 Forbidden)", () => {
    expect(() =>
      evaluateCancellationEligibility({
        bookingUserId: "user-1",
        requestingUserId: "user-2",
        status: "confirmed",
        eventDate: FUTURE,
        tickets: 2,
        now: NOW,
      })
    ).toThrow(ForbiddenError);
  });

  it("prevents cancelling an already-cancelled booking twice (409 Conflict)", () => {
    expect(() =>
      evaluateCancellationEligibility({
        bookingUserId: "user-1",
        requestingUserId: "user-1",
        status: "cancelled",
        eventDate: FUTURE,
        tickets: 2,
        now: NOW,
      })
    ).toThrow(ConflictError);
  });

  it("prevents cancelling a booking once the event has started or passed", () => {
    expect(() =>
      evaluateCancellationEligibility({
        bookingUserId: "user-1",
        requestingUserId: "user-1",
        status: "confirmed",
        eventDate: PAST,
        tickets: 2,
        now: NOW,
      })
    ).toThrow(ValidationError);
  });
});

describe("Event Search Query Parameter Parsing", () => {
  it("parses combined keyword, category, date range, price range, and sort filters", () => {
    const params = new URLSearchParams({
      q: "jazz",
      venue: "amphitheater",
      category: "concert",
      startDate: "2026-06-01",
      endDate: "2026-07-31",
      minPrice: "25",
      maxPrice: "150.5",
      sort: "price_asc",
    });

    const filters = parseEventSearchParams(params);
    expect(filters.q).toBe("jazz");
    expect(filters.venue).toBe("amphitheater");
    expect(filters.category).toBe("concert");
    expect(filters.minPriceCents).toBe(2500);
    expect(filters.maxPriceCents).toBe(15050);
    expect(filters.sort).toBe("price_asc");
    expect(filters.endDate?.toISOString()).toBe("2026-07-31T23:59:59.999Z");
  });

  it("rejects inverted price ranges and inverted date ranges", () => {
    expect(() =>
      parseEventSearchParams(
        new URLSearchParams({ minPrice: "200", maxPrice: "100" })
      )
    ).toThrow(ValidationError);

    expect(() =>
      parseEventSearchParams(
        new URLSearchParams({
          startDate: "2026-08-10",
          endDate: "2026-08-01",
        })
      )
    ).toThrow(ValidationError);
  });

  it("rejects unknown event categories", () => {
    expect(() =>
      parseEventSearchParams(new URLSearchParams({ category: "webinar" }))
    ).toThrow(ValidationError);
  });

  it("bounds free-text search inputs before querying the database", () => {
    for (const key of ["q", "name", "venue"]) {
      expect(() =>
        parseEventSearchParams(new URLSearchParams({ [key]: "x".repeat(121) }))
      ).toThrow(ValidationError);
    }
  });
});

describe("Seat Occupancy Fill Indicator", () => {
  it("maps empty/low (<50%) to green, partially filled (50-79%) to orange, and almost-full/sold-out (>=80%) to red", () => {
    expect(
      getSeatFillState({
        totalSeats: 100,
        seatsAvailable: 100,
        isPast: false,
        isSoldOut: false,
      })
    ).toEqual({ bookedPct: 0, widthPct: 4, barColorClass: "bg-[#1B7F4F]" });

    expect(
      getSeatFillState({
        totalSeats: 100,
        seatsAvailable: 40,
        isPast: false,
        isSoldOut: false,
      })
    ).toEqual({ bookedPct: 60, widthPct: 60, barColorClass: "bg-[#D97706]" });

    expect(
      getSeatFillState({
        totalSeats: 220,
        seatsAvailable: 6,
        isPast: false,
        isSoldOut: false,
      })
    ).toEqual({ bookedPct: 97, widthPct: 97, barColorClass: "bg-[#DC2626]" });

    expect(
      getSeatFillState({
        totalSeats: 800,
        seatsAvailable: 0,
        isPast: false,
        isSoldOut: true,
      })
    ).toEqual({ bookedPct: 100, widthPct: 100, barColorClass: "bg-[#DC2626]" });
  });
});
