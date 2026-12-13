import type { EventCategory, EventDTO } from "@/lib/types";

export const SORT_OPTIONS = [
  { value: "date_asc", label: "Soonest first" },
  { value: "date_desc", label: "Latest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "seats_desc", label: "Most seats available" },
] as const;

export interface PreviewFilters {
  query: string;
  category: EventCategory | "all";
  venue: string;
  minPrice: string;
  maxPrice: string;
  startDate: string;
  endDate: string;
  sort: string;
}

/** Local filtering of the already-rendered upcoming preview; REST stays protected. */
export function filterPreview(
  items: EventDTO[],
  f: PreviewFilters
): EventDTO[] {
  const query = f.query.trim().toLowerCase();
  const venue = f.venue.trim().toLowerCase();
  const start = f.startDate
    ? new Date(`${f.startDate}T00:00:00Z`).getTime()
    : -Infinity;
  const end = f.endDate
    ? new Date(`${f.endDate}T23:59:59Z`).getTime()
    : Infinity;
  const min = f.minPrice.trim() ? Number(f.minPrice) : -Infinity;
  const max = f.maxPrice.trim() ? Number(f.maxPrice) : Infinity;

  return items
    .filter((event) => {
      const eventTime = new Date(event.eventDate).getTime();
      const text =
        `${event.name} ${event.venue} ${event.city} ${event.category} ${event.eventCode} ${event.description}`.toLowerCase();
      return (
        !event.isPast &&
        (f.category === "all" || event.category === f.category) &&
        (!query || text.includes(query)) &&
        (!venue || `${event.venue} ${event.city}`.toLowerCase().includes(venue)) &&
        eventTime >= start &&
        eventTime <= end &&
        event.ticketPrice >= min &&
        event.ticketPrice <= max
      );
    })
    .sort((a, b) => {
      if (f.sort === "price_asc") return a.ticketPriceCents - b.ticketPriceCents;
      if (f.sort === "price_desc") return b.ticketPriceCents - a.ticketPriceCents;
      if (f.sort === "date_desc") {
        return (
          new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime()
        );
      }
      if (f.sort === "seats_desc") return b.seatsAvailable - a.seatsAvailable;
      return new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
    });
}
