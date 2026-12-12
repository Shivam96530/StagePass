import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { bookings, events, users } from "./schema";

function daysFromNow(days: number, hourUtc = 23, minuteUtc = 30): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return d;
}

async function seed() {
  // These published credentials exist solely for a local assessment demo.
  // Production administrators must be provisioned separately, not from this seed.
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo accounts cannot be seeded in production.");
  }
  console.log("Seeding StagePass development database...");

  const adminPasswordHash = await bcrypt.hash("AdminPass123!", 12);
  const userPasswordHash = await bcrypt.hash("UserPass123!", 12);

  const seedUsers = [
    {
      name: "Elena Vance",
      email: "admin@stagepass.dev",
      passwordHash: adminPasswordHash,
      role: "ADMIN" as const,
    },
    {
      name: "Alex Rivera",
      email: "alex@example.com",
      passwordHash: userPasswordHash,
      role: "USER" as const,
    },
    {
      name: "Maya Chen",
      email: "maya@example.com",
      passwordHash: userPasswordHash,
      role: "USER" as const,
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of seedUsers) {
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, u.email))
      .limit(1);

    if (existing) {
      userMap.set(u.email, existing.id);
    } else {
      const [inserted] = await db.insert(users).values(u).returning();
      userMap.set(u.email, inserted.id);
    }
  }

  const adminId = userMap.get("admin@stagepass.dev")!;
  const alexId = userMap.get("alex@example.com")!;
  const mayaId = userMap.get("maya@example.com")!;

  const seedEvents = [
    {
      eventCode: "CON-2026-001",
      name: "Midnight Pulse World Tour",
      description:
        "An expansive audiovisual headline concert blending analog synthesizers, live strings, and spatial arena acoustics across a two-hour uninterrupted set.",
      venue: "Beacon Pavilion Arena",
      city: "New York, NY",
      category: "concert" as const,
      eventDate: daysFromNow(18, 23, 30),
      ticketPriceCents: 9500,
      totalSeats: 400,
      seatsAvailable: 42,
      imageUrl: "/images/hero-concert.jpg",
      featured: true,
      createdBy: adminId,
    },
    {
      eventCode: "JAZ-2026-002",
      name: "Twilight Symphony & Jazz Quartet",
      description:
        "Experience modern chamber jazz beneath open redwood skies as the Quartet reunites with a 24-piece twilight ensemble for one intimate evening.",
      venue: "Redwoods Open-Air Amphitheater",
      city: "San Francisco, CA",
      category: "concert" as const,
      eventDate: daysFromNow(11, 2, 0),
      ticketPriceCents: 6800,
      totalSeats: 220,
      seatsAvailable: 6,
      imageUrl: "/images/event-jazz.jpg",
      featured: false,
      createdBy: adminId,
    },
    {
      eventCode: "CNF-2026-003",
      name: "Northstar Systems & AI Summit",
      description:
        "Full-day single-track engineering conference covering distributed databases, reliable AI orchestration, and test-driven systems architecture.",
      venue: "Civic Oak Auditorium",
      city: "Austin, TX",
      category: "conference" as const,
      eventDate: daysFromNow(26, 14, 0),
      ticketPriceCents: 24000,
      totalSeats: 500,
      seatsAvailable: 118,
      imageUrl: "/images/event-conference.jpg",
      featured: true,
      createdBy: adminId,
    },
    {
      eventCode: "SPT-2026-004",
      name: "Grand Harbour Open Finals",
      description:
        "Championship evening finals played under illuminated court trusses. Reserved lower-bowl seating with direct sideline views.",
      venue: "Harbourside Center Court",
      city: "Chicago, IL",
      category: "sports" as const,
      eventDate: daysFromNow(33, 23, 0),
      ticketPriceCents: 14500,
      totalSeats: 800,
      seatsAvailable: 0,
      imageUrl: "/images/event-sports.jpg",
      featured: false,
      createdBy: adminId,
    },
    {
      eventCode: "THR-2026-005",
      name: "The Glass Orchard — Evening Gala",
      description:
        "Olivier-nominated contemporary drama staged in an intimate architectural timber set with live cello underscoring and post-show talkback.",
      venue: "Lyric Grand Theatre",
      city: "Boston, MA",
      category: "theatre" as const,
      eventDate: daysFromNow(9, 23, 30),
      ticketPriceCents: 11250,
      totalSeats: 180,
      seatsAvailable: 29,
      imageUrl: "/images/event-theatre.jpg",
      featured: false,
      createdBy: adminId,
    },
    {
      eventCode: "FST-2026-006",
      name: "Solstice Rooftop Sunset Sessions",
      description:
        "Curated golden-hour gathering featuring three international selectors, craft botanical pours, and sweeping twilight views above downtown.",
      venue: "The Skyline Terrace",
      city: "Los Angeles, CA",
      category: "festival" as const,
      eventDate: daysFromNow(41, 1, 0),
      ticketPriceCents: 7800,
      totalSeats: 300,
      seatsAvailable: 84,
      imageUrl: "/images/event-festival.jpg",
      featured: false,
      createdBy: adminId,
    },
    {
      eventCode: "CNF-2026-007",
      name: "Forma Conservatory Design Forum",
      description:
        "An intimate symposium uniting typographers, interaction designers, and creative engineers inside Seattle's sunlit botanical glass pavilion.",
      venue: "Botanical Glass Pavilion",
      city: "Seattle, WA",
      category: "conference" as const,
      eventDate: daysFromNow(48, 16, 30),
      ticketPriceCents: 16500,
      totalSeats: 140,
      seatsAvailable: 37,
      imageUrl: "/images/event-design.jpg",
      featured: false,
      createdBy: adminId,
    },
    {
      eventCode: "CMD-2026-008",
      name: "Velvet Room Late-Night Showcase",
      description:
        "Unannounced lineup of five acclaimed touring comics performing tight new material in our 90-seat candlelit subterranean room.",
      venue: "The Mercer Underground",
      city: "New York, NY",
      category: "comedy" as const,
      eventDate: daysFromNow(6, 2, 0),
      ticketPriceCents: 4200,
      totalSeats: 90,
      seatsAvailable: 14,
      imageUrl: "/images/event-comedy.jpg",
      featured: false,
      createdBy: adminId,
    },
    {
      eventCode: "CON-2026-000",
      name: "Winter Acoustic Residency (Encore)",
      description:
        "Archived residency finale featuring stripped-back folk and piano arrangements. Retained for booking history verification.",
      venue: "Foundry Music Hall",
      city: "Portland, OR",
      category: "concert" as const,
      eventDate: daysFromNow(-12, 3, 0),
      ticketPriceCents: 5500,
      totalSeats: 160,
      seatsAvailable: 19,
      imageUrl: "/images/event-jazz.jpg",
      featured: false,
      createdBy: adminId,
    },
  ];

  const eventMap = new Map<string, string>();
  for (const ev of seedEvents) {
    const [existing] = await db
      .select()
      .from(events)
      .where(eq(events.eventCode, ev.eventCode))
      .limit(1);

    if (existing) {
      eventMap.set(ev.eventCode, existing.id);
    } else {
      const [inserted] = await db.insert(events).values(ev).returning();
      eventMap.set(ev.eventCode, inserted.id);
    }
  }

  const seedBookings = [
    {
      bookingRef: "SP-2026-A104F2",
      userId: alexId,
      eventId: eventMap.get("CON-2026-001")!,
      tickets: 2,
      unitPriceCents: 9500,
      totalPriceCents: 19000,
      status: "confirmed" as const,
      bookedAt: daysFromNow(-3, 18, 15),
      cancelledAt: null,
    },
    {
      bookingRef: "SP-2026-B209C4",
      userId: alexId,
      eventId: eventMap.get("THR-2026-005")!,
      tickets: 3,
      unitPriceCents: 11250,
      totalPriceCents: 33750,
      status: "confirmed" as const,
      bookedAt: daysFromNow(-2, 14, 40),
      cancelledAt: null,
    },
    {
      bookingRef: "SP-2026-C318D9",
      userId: alexId,
      eventId: eventMap.get("CMD-2026-008")!,
      tickets: 1,
      unitPriceCents: 4200,
      totalPriceCents: 4200,
      status: "cancelled" as const,
      bookedAt: daysFromNow(-4, 21, 5),
      cancelledAt: daysFromNow(-3, 9, 30),
    },
    {
      bookingRef: "SP-2026-D412E1",
      userId: alexId,
      eventId: eventMap.get("CON-2026-000")!,
      tickets: 2,
      unitPriceCents: 5500,
      totalPriceCents: 11000,
      status: "confirmed" as const,
      bookedAt: daysFromNow(-20, 11, 20),
      cancelledAt: null,
    },
    {
      bookingRef: "SP-2026-M501K8",
      userId: mayaId,
      eventId: eventMap.get("CNF-2026-003")!,
      tickets: 2,
      unitPriceCents: 24000,
      totalPriceCents: 48000,
      status: "confirmed" as const,
      bookedAt: daysFromNow(-1, 16, 0),
      cancelledAt: null,
    },
  ];

  for (const b of seedBookings) {
    const [existing] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.bookingRef, b.bookingRef))
      .limit(1);

    if (!existing) {
      await db.insert(bookings).values(b);
    }
  }

  console.log(
    `Seed complete: ${seedUsers.length} users, ${seedEvents.length} events, ${seedBookings.length} bookings ensured.`
  );
  console.log("Demo Admin:    admin@stagepass.dev / AdminPass123!");
  console.log("Demo Customer: alex@example.com / UserPass123!");
  console.log("Demo User 2:   maya@example.com / UserPass123!");
}

seed()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await pool.end();
    process.exit(1);
  });
