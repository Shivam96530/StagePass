import crypto from "node:crypto";
import { z } from "zod";
import { ConflictError, ForbiddenError, ValidationError } from "@/lib/errors";
import {
  CATEGORY_META,
  EVENT_CATEGORIES,
  type BookingDTO,
  type BookingStatus,
  type EventCategory,
  type EventDTO,
} from "@/lib/types";
import type { BookingRecord, EventRecord } from "@/db/schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function normalizeEventCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function dollarsToCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new ValidationError("Ticket price must be a non-negative number.");
  }
  return Math.round(amount * 100);
}

export function centsToDollars(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith("/images/") && !trimmed.includes("..")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function generateBookingRef(now = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SP-${year}-${suffix}`;
}

export const registerSchema = z.object({
  name: z
    .string({ error: "Full name is required." })
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be 100 characters or fewer."),
  email: z
    .string({ error: "Email address is required." })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address.")
    .max(160, "Email address is too long."),
  password: z
    .string({ error: "Password is required." })
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password must be 128 characters or fewer."),
});

export const loginSchema = z.object({
  email: z
    .string({ error: "Email address is required." })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address."),
  password: z
    .string({ error: "Password is required." })
    .min(1, "Password is required."),
});

const isoDateStringSchema = z
  .string({ error: "Event date and time is required." })
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Event date and time must be a valid ISO date string.",
  })
  .transform((value) => new Date(value));

const eventCodeSchema = z
  .string({ error: "Event code is required." })
  .trim()
  .min(2, "Event code must be at least 2 characters.")
  .max(64, "Event code must be 64 characters or fewer.")
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "Event code may only contain letters, numbers, hyphens, and underscores."
  )
  .transform(normalizeEventCode);

const categorySchema = z
  .string({ error: "Category is required." })
  .trim()
  .toLowerCase()
  .refine((v): v is EventCategory =>
    (EVENT_CATEGORIES as readonly string[]).includes(v),
    {
      message: `Category must be one of: ${EVENT_CATEGORIES.join(", ")}.`,
    }
  );

const positiveWholeInteger = (fieldLabel: string) =>
  z
    .number({
      error: `${fieldLabel} must be a whole number of at least 1.`,
    })
    .finite(`${fieldLabel} must be a valid finite number.`)
    .int(`${fieldLabel} must be a whole number (no decimals).`)
    .min(1, `${fieldLabel} must be at least 1.`)
    .max(100_000, `${fieldLabel} exceeds the maximum allowed per transaction.`);

const nonNegativeWholeInteger = (fieldLabel: string) =>
  z
    .number({
      error: `${fieldLabel} must be a non-negative whole number.`,
    })
    .finite(`${fieldLabel} must be a valid finite number.`)
    .int(`${fieldLabel} must be a whole number (no decimals).`)
    .min(0, `${fieldLabel} cannot be negative.`)
    .max(1_000_000, `${fieldLabel} exceeds venue capacity limits.`);

export const createEventSchema = z
  .object({
    eventCode: eventCodeSchema,
    name: z
      .string({ error: "Event name is required." })
      .trim()
      .min(2, "Event name must be at least 2 characters.")
      .max(180, "Event name must be 180 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be 2000 characters or fewer.")
      .optional()
      .default(""),
    venue: z
      .string({ error: "Venue is required." })
      .trim()
      .min(2, "Venue must be at least 2 characters.")
      .max(180, "Venue must be 180 characters or fewer."),
    city: z
      .string()
      .trim()
      .max(100, "City must be 100 characters or fewer.")
      .optional()
      .default(""),
    category: categorySchema,
    eventDate: isoDateStringSchema,
    ticketPrice: z
      .number({ error: "Ticket price is required and must be a number." })
      .finite("Ticket price must be a finite number.")
      .min(0, "Ticket price cannot be negative.")
      .max(100_000, "Ticket price exceeds maximum limit."),
    seatsAvailable: nonNegativeWholeInteger("Seats available"),
    totalSeats: nonNegativeWholeInteger("Total seats").optional(),
    imageUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || isSafeImageUrl(v), {
        message: "Image URL must be an http(s) URL or a local /images/ asset.",
      })
      .optional(),
    featured: z.boolean().optional().default(false),
  })
  .transform((data) => {
    const resolvedTotal =
      data.totalSeats !== undefined
        ? Math.max(data.totalSeats, data.seatsAvailable)
        : data.seatsAvailable;
    const resolvedImage =
      data.imageUrl && data.imageUrl.length > 0
        ? data.imageUrl
        : CATEGORY_META[data.category].defaultImage;
    return {
      ...data,
      ticketPriceCents: dollarsToCents(data.ticketPrice),
      totalSeats: resolvedTotal,
      imageUrl: resolvedImage,
    };
  });

export const updateEventSchema = z
  .object({
    eventCode: eventCodeSchema.optional(),
    name: z
      .string()
      .trim()
      .min(2, "Event name must be at least 2 characters.")
      .max(180, "Event name must be 180 characters or fewer.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be 2000 characters or fewer.")
      .optional(),
    venue: z
      .string()
      .trim()
      .min(2, "Venue must be at least 2 characters.")
      .max(180, "Venue must be 180 characters or fewer.")
      .optional(),
    city: z
      .string()
      .trim()
      .max(100, "City must be 100 characters or fewer.")
      .optional(),
    category: categorySchema.optional(),
    eventDate: isoDateStringSchema.optional(),
    ticketPrice: z
      .number()
      .finite("Ticket price must be a finite number.")
      .min(0, "Ticket price cannot be negative.")
      .max(100_000, "Ticket price exceeds maximum limit.")
      .optional(),
    seatsAvailable: nonNegativeWholeInteger("Seats available").optional(),
    totalSeats: nonNegativeWholeInteger("Total seats").optional(),
    imageUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || isSafeImageUrl(v), {
        message: "Image URL must be an http(s) URL or a local /images/ asset.",
      })
      .optional(),
    featured: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const bookTicketsSchema = z.object({
  tickets: positiveWholeInteger("Ticket count"),
});

export const addSeatsSchema = z.object({
  seats: positiveWholeInteger("Seat count"),
});

export const cancelTicketsSchema = z.object({
  tickets: positiveWholeInteger("Ticket count").optional(),
});

/**
 * Pure helper accepting common API alias keys for event creation/updating
 * (e.g. `date` or `dateTime` mapped to `eventDate`).
 */
export function normalizeEventPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ValidationError("Request body must be a JSON object.");
  }
  const body = { ...(raw as Record<string, unknown>) };
  if (body.eventDate === undefined) {
    if (body.dateTime !== undefined) body.eventDate = body.dateTime;
    else if (body.date !== undefined) body.eventDate = body.date;
  }
  if (body.eventCode === undefined && body.code !== undefined) {
    body.eventCode = body.code;
  }
  if (body.ticketPrice === undefined && body.price !== undefined) {
    body.ticketPrice = body.price;
  }
  if (body.seatsAvailable === undefined && body.seats !== undefined) {
    body.seatsAvailable = body.seats;
  }
  delete body.dateTime;
  delete body.date;
  delete body.code;
  delete body.price;
  delete body.seats;
  return body;
}

/**
 * Pure domain rule evaluator for booking tickets.
 * Enforces:
 * 1. Ticket count is a whole number >= 1
 * 2. Event date/time has not already passed
 * 3. Sufficient seats available
 * 4. Snapshot total price = unitPriceCents * requestedTickets
 */
export function evaluateBookingEligibility(params: {
  eventDate: Date;
  seatsAvailable: number;
  unitPriceCents: number;
  requestedTickets: number;
  now?: Date;
}): {
  unitPriceCents: number;
  totalPriceCents: number;
  remainingSeats: number;
} {
  const now = params.now ?? new Date();

  if (
    typeof params.requestedTickets !== "number" ||
    !Number.isFinite(params.requestedTickets) ||
    !Number.isInteger(params.requestedTickets) ||
    params.requestedTickets < 1
  ) {
    throw new ValidationError(
      "Ticket count must be a whole number of at least 1."
    );
  }

  if (params.eventDate.getTime() <= now.getTime()) {
    throw new ValidationError(
      "Cannot book tickets for an event that has already started or passed."
    );
  }

  if (params.seatsAvailable <= 0) {
    throw new ConflictError("This event is sold out.");
  }

  if (params.requestedTickets > params.seatsAvailable) {
    throw new ConflictError(
      `Not enough seats available. Requested ${params.requestedTickets}, but only ${params.seatsAvailable} seat${params.seatsAvailable === 1 ? "" : "s"} remaining.`
    );
  }

  const totalPriceCents = params.unitPriceCents * params.requestedTickets;
  if (!Number.isSafeInteger(totalPriceCents) || totalPriceCents > 2_147_483_647) {
    throw new ValidationError("Order total exceeds the supported price limit.");
  }

  return {
    unitPriceCents: params.unitPriceCents,
    totalPriceCents,
    remainingSeats: params.seatsAvailable - params.requestedTickets,
  };
}

/**
 * Pure domain rule evaluator for cancelling a booking (full or partial).
 * Enforces:
 * 1. Only the user who created the booking can cancel it
 * 2. A booking cannot be cancelled twice
 * 3. Only before the event starts
 * 4. Optional partial ticket count must be a whole number between 1 and held tickets
 */
export function evaluateCancellationEligibility(params: {
  bookingUserId: string;
  requestingUserId: string;
  status: BookingStatus;
  eventDate: Date;
  tickets: number;
  requestedTickets?: number;
  now?: Date;
}): {
  restoredSeats: number;
  remainingTickets: number;
  isFullCancellation: boolean;
} {
  const now = params.now ?? new Date();

  if (params.bookingUserId !== params.requestingUserId) {
    throw new ForbiddenError("You can only cancel your own bookings.");
  }

  if (params.status === "cancelled") {
    throw new ConflictError("This booking has already been cancelled.");
  }

  if (params.eventDate.getTime() <= now.getTime()) {
    throw new ValidationError(
      "Cannot cancel a booking after the event has already started."
    );
  }

  if (params.requestedTickets !== undefined) {
    if (
      typeof params.requestedTickets !== "number" ||
      !Number.isFinite(params.requestedTickets) ||
      !Number.isInteger(params.requestedTickets) ||
      params.requestedTickets < 1
    ) {
      throw new ValidationError(
        "Ticket count must be a whole number of at least 1."
      );
    }
    if (params.requestedTickets > params.tickets) {
      throw new ConflictError(
        `Cannot cancel ${params.requestedTickets} ticket${params.requestedTickets === 1 ? "" : "s"}; this booking only holds ${params.tickets}.`
      );
    }
  }

  const restoredSeats = params.requestedTickets ?? params.tickets;
  const remainingTickets = params.tickets - restoredSeats;

  return {
    restoredSeats,
    remainingTickets,
    isFullCancellation: remainingTickets === 0,
  };
}

export interface EventSearchFilters {
  q?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: Date;
  endDate?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
  includePast: boolean;
  sort: "date_asc" | "date_desc" | "price_asc" | "price_desc" | "seats_desc";
}

export function parseEventSearchParams(
  params: URLSearchParams
): EventSearchFilters {
  const filters: EventSearchFilters = {
    includePast: params.get("includePast") === "true",
    sort: "date_asc",
  };

  for (const field of ["q", "name", "venue"] as const) {
    const value = params.get(field)?.trim();
    if (value && value.length > 120) {
      throw new ValidationError(`${field} must be 120 characters or fewer.`);
    }
    if (value) filters[field] = value;
  }

  const categoryRaw = params.get("category")?.trim().toLowerCase();
  if (categoryRaw && categoryRaw !== "all") {
    if (!(EVENT_CATEGORIES as readonly string[]).includes(categoryRaw)) {
      throw new ValidationError(
        `Invalid category '${categoryRaw}'. Expected one of: ${EVENT_CATEGORIES.join(", ")}.`
      );
    }
    filters.category = categoryRaw as EventCategory;
  }

  const startRaw = (
    params.get("startDate") ??
    params.get("from") ??
    params.get("dateFrom")
  )?.trim();
  if (startRaw) {
    const parsed = new Date(startRaw);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError("startDate must be a valid date.");
    }
    filters.startDate = parsed;
  }

  const endRaw = (
    params.get("endDate") ??
    params.get("to") ??
    params.get("dateTo")
  )?.trim();
  if (endRaw) {
    // If date-only YYYY-MM-DD is given, include the full UTC day
    const normalizedEnd = /^\d{4}-\d{2}-\d{2}$/.test(endRaw)
      ? `${endRaw}T23:59:59.999Z`
      : endRaw;
    const parsed = new Date(normalizedEnd);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError("endDate must be a valid date.");
    }
    filters.endDate = parsed;
  }

  if (
    filters.startDate &&
    filters.endDate &&
    filters.startDate.getTime() > filters.endDate.getTime()
  ) {
    throw new ValidationError("startDate cannot be later than endDate.");
  }

  const minPriceRaw = params.get("minPrice")?.trim();
  if (minPriceRaw !== undefined && minPriceRaw !== "") {
    const minVal = Number(minPriceRaw);
    if (!Number.isFinite(minVal) || minVal < 0) {
      throw new ValidationError("minPrice must be a non-negative number.");
    }
    filters.minPriceCents = dollarsToCents(minVal);
  }

  const maxPriceRaw = params.get("maxPrice")?.trim();
  if (maxPriceRaw !== undefined && maxPriceRaw !== "") {
    const maxVal = Number(maxPriceRaw);
    if (!Number.isFinite(maxVal) || maxVal < 0) {
      throw new ValidationError("maxPrice must be a non-negative number.");
    }
    filters.maxPriceCents = dollarsToCents(maxVal);
  }

  if (
    filters.minPriceCents !== undefined &&
    filters.maxPriceCents !== undefined &&
    filters.minPriceCents > filters.maxPriceCents
  ) {
    throw new ValidationError("minPrice cannot be greater than maxPrice.");
  }

  const sortRaw = params.get("sort")?.trim();
  if (
    sortRaw === "date_asc" ||
    sortRaw === "date_desc" ||
    sortRaw === "price_asc" ||
    sortRaw === "price_desc" ||
    sortRaw === "seats_desc"
  ) {
    filters.sort = sortRaw;
  }

  return filters;
}

export function serializeEvent(row: EventRecord, now = new Date()): EventDTO {
  const isPast = row.eventDate.getTime() <= now.getTime();
  const isSoldOut = row.seatsAvailable <= 0;
  const totalSeats = Math.max(row.totalSeats, row.seatsAvailable);
  return {
    id: row.id,
    eventCode: row.eventCode,
    name: row.name,
    description: row.description,
    venue: row.venue,
    city: row.city,
    category: row.category,
    eventDate: row.eventDate.toISOString(),
    ticketPrice: centsToDollars(row.ticketPriceCents),
    ticketPriceCents: row.ticketPriceCents,
    totalSeats,
    seatsAvailable: row.seatsAvailable,
    seatsBooked: Math.max(0, totalSeats - row.seatsAvailable),
    imageUrl: row.imageUrl || CATEGORY_META[row.category].defaultImage,
    featured: row.featured,
    isPast,
    isSoldOut,
    canBook: !isPast && !isSoldOut,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeBooking(
  booking: BookingRecord,
  event: EventRecord,
  now = new Date()
): BookingDTO {
  const eventDto = serializeEvent(event, now);
  let canCancel = true;
  let cancelDisabledReason: string | null = null;

  if (booking.status === "cancelled") {
    canCancel = false;
    cancelDisabledReason = "Already cancelled";
  } else if (eventDto.isPast) {
    canCancel = false;
    cancelDisabledReason = "Event has started";
  }

  return {
    id: booking.id,
    bookingRef: booking.bookingRef,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPrice: centsToDollars(booking.unitPriceCents),
    unitPriceCents: booking.unitPriceCents,
    totalPrice: centsToDollars(booking.totalPriceCents),
    totalPriceCents: booking.totalPriceCents,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    canCancel,
    cancelDisabledReason,
    event: eventDto,
  };
}
