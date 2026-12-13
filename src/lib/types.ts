export const EVENT_CATEGORIES = [
  "concert",
  "conference",
  "sports",
  "theatre",
  "festival",
  "comedy",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];
export type UserRole = "USER" | "ADMIN";
export type BookingStatus = "confirmed" | "cancelled";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface EventDTO {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city: string;
  category: EventCategory;
  eventDate: string;
  ticketPrice: number;
  ticketPriceCents: number;
  totalSeats: number;
  seatsAvailable: number;
  seatsBooked: number;
  imageUrl: string;
  featured: boolean;
  isPast: boolean;
  isSoldOut: boolean;
  canBook: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingDTO {
  id: string;
  bookingRef: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  unitPriceCents: number;
  totalPrice: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  cancelDisabledReason: string | null;
  event: EventDTO;
}

export interface AuthResponseDTO {
  token: string;
  accessToken: string;
  user: PublicUser;
}

export interface AdminStatsDTO {
  totalEvents: number;
  upcomingEvents: number;
  soldOutEvents: number;
  totalSeatsRemaining: number;
  totalTicketsSold: number;
  confirmedBookings: number;
  cancelledBookings: number;
  grossRevenue: number;
}

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; plural: string; defaultImage: string; badgeClass: string; glowRgb: string }
> = {
  concert: {
    label: "Concert",
    plural: "Concerts",
    defaultImage: "/images/event-jazz.jpg",
    glowRgb: "232, 82, 46",
    badgeClass: "bg-warm-bg text-accent-text border-accent/35",
  },
  conference: {
    label: "Conference",
    plural: "Conferences",
    defaultImage: "/images/event-conference.jpg",
    glowRgb: "102, 149, 230",
    badgeClass: "bg-blue-bg text-blue-text border-blue-line",
  },
  sports: {
    label: "Sports",
    plural: "Sports",
    defaultImage: "/images/event-sports.jpg",
    glowRgb: "70, 174, 123",
    badgeClass: "bg-success-bg text-success border-success-line",
  },
  theatre: {
    label: "Theatre",
    plural: "Theatre",
    defaultImage: "/images/event-theatre.jpg",
    glowRgb: "196, 100, 157",
    badgeClass: "bg-error-bg text-error border-error-line",
  },
  festival: {
    label: "Festival",
    plural: "Festivals",
    defaultImage: "/images/event-festival.jpg",
    glowRgb: "236, 167, 76",
    badgeClass: "bg-gold-bg text-gold border-gold/45",
  },
  comedy: {
    label: "Comedy",
    plural: "Comedy",
    defaultImage: "/images/event-comedy.jpg",
    glowRgb: "166, 122, 222",
    badgeClass: "bg-purple-bg text-purple-text border-purple-line",
  },
};

export const IMAGE_PRESETS = [
  { label: "Arena Concert", url: "/images/hero-concert.jpg" },
  { label: "Twilight Jazz & Symphony", url: "/images/event-jazz.jpg" },
  { label: "Keynote Auditorium", url: "/images/event-conference.jpg" },
  { label: "Championship Stadium", url: "/images/event-sports.jpg" },
  { label: "Grand Theatre", url: "/images/event-theatre.jpg" },
  { label: "Sunset Rooftop Festival", url: "/images/event-festival.jpg" },
  { label: "Glass Design Conservatory", url: "/images/event-design.jpg" },
  { label: "Intimate Comedy Club", url: "/images/event-comedy.jpg" },
] as const;

export function formatCurrency(dollars: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

export function formatCurrencyExact(dollars: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

export function formatEventDateShort(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDateTile(iso: string): { month: string; day: string } {
  const date = new Date(iso);
  return {
    month: new Intl.DateTimeFormat("en-US", { month: "short" })
      .format(date)
      .toUpperCase(),
    day: new Intl.DateTimeFormat("en-US", { day: "2-digit" }).format(date),
  };
}

/**
 * Shared capacity-bar state: green when empty/low occupancy (<50%),
 * orange when partially filled (50%-79%), red when almost full (>=80%) or sold out (100%).
 */
export function getSeatFillState(
  event: Pick<EventDTO, "totalSeats" | "seatsAvailable" | "isPast" | "isSoldOut">
): { bookedPct: number; widthPct: number; barColorClass: string } {
  const seatsBooked = Math.max(0, event.totalSeats - event.seatsAvailable);
  const bookedPct =
    event.totalSeats > 0
      ? Math.min(100, Math.round((seatsBooked / event.totalSeats) * 100))
      : 0;
  const widthPct = event.isSoldOut ? 100 : Math.max(4, bookedPct);

  let barColorClass = "bg-[#1B7F4F]";
  if (event.isPast) {
    barColorClass = "bg-subtle";
  } else if (event.isSoldOut || bookedPct >= 80) {
    barColorClass = "bg-[#DC2626]";
  } else if (bookedPct >= 50) {
    barColorClass = "bg-[#D97706]";
  }

  return { bookedPct, widthPct, barColorClass };
}
