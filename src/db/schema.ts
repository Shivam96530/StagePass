import {
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", ["USER", "ADMIN"]);

export const eventCategoryEnum = pgEnum("event_category", [
  "concert",
  "conference",
  "sports",
  "theatre",
  "festival",
  "comedy",
]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "confirmed",
  "cancelled",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").default("USER").notNull(),
    /** Incremented on sign-out to invalidate every previously issued JWT. */
    sessionVersion: integer("session_version").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("users_email_idx").on(table.email),
    check("users_session_version_non_negative", sql`${table.sessionVersion} >= 0`),
  ]
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventCode: varchar("event_code", { length: 64 }).notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    venue: text("venue").notNull(),
    city: text("city").notNull().default(""),
    category: eventCategoryEnum("category").notNull(),
    eventDate: timestamp("event_date", { withTimezone: true }).notNull(),
    /** Integer cents avoid floating-point drift. */
    ticketPriceCents: integer("ticket_price_cents").notNull(),
    totalSeats: integer("total_seats").notNull(),
    seatsAvailable: integer("seats_available").notNull(),
    imageUrl: text("image_url").notNull().default("/images/event-jazz.jpg"),
    featured: boolean("featured").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("events_date_idx").on(table.eventDate),
    index("events_category_idx").on(table.category),
    index("events_price_idx").on(table.ticketPriceCents),
    check("events_seats_non_negative", sql`${table.seatsAvailable} >= 0`),
    check("events_total_seats_non_negative", sql`${table.totalSeats} >= 0`),
    check("events_seats_within_capacity", sql`${table.seatsAvailable} <= ${table.totalSeats}`),
    check("events_price_non_negative", sql`${table.ticketPriceCents} >= 0`),
  ]
);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingRef: varchar("booking_ref", { length: 32 }).notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    tickets: integer("tickets").notNull(),
    /** Immutable price snapshot at booking time, in integer cents. */
    unitPriceCents: integer("unit_price_cents").notNull(),
    totalPriceCents: integer("total_price_cents").notNull(),
    status: bookingStatusEnum("status").default("confirmed").notNull(),
    bookedAt: timestamp("booked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (table) => [
    index("bookings_user_idx").on(table.userId),
    index("bookings_event_idx").on(table.eventId),
    index("bookings_status_idx").on(table.status),
    index("bookings_booked_at_idx").on(table.bookedAt),
    check("bookings_tickets_positive", sql`${table.tickets} >= 1`),
    check("bookings_unit_price_non_negative", sql`${table.unitPriceCents} >= 0`),
    check("bookings_total_non_negative", sql`${table.totalPriceCents} >= 0`),
    check(
      "bookings_total_matches_quantity",
      sql`${table.totalPriceCents}::bigint = ${table.unitPriceCents}::bigint * ${table.tickets}::bigint`
    ),
  ]
);

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  createdEvents: many(events),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  creator: one(users, {
    fields: [events.createdBy],
    references: [users.id],
  }),
  bookings: many(bookings),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  user: one(users, {
    fields: [bookings.userId],
    references: [users.id],
  }),
  event: one(events, {
    fields: [bookings.eventId],
    references: [events.id],
  }),
}));

export type UserRecord = typeof users.$inferSelect;
export type EventRecord = typeof events.$inferSelect;
export type BookingRecord = typeof bookings.$inferSelect;
export type EventCategory = (typeof eventCategoryEnum.enumValues)[number];
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type BookingStatus = (typeof bookingStatusEnum.enumValues)[number];
