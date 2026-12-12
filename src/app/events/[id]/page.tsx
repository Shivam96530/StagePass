import React from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Hash,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { getEventById, listEvents, searchEvents } from "@/lib/services/events-service";
import { CATEGORY_META, formatEventDateShort, type EventDTO } from "@/lib/types";
import { EventBookingPanel } from "@/components/EventBookingPanel";
import { RelatedEvents } from "@/components/RelatedEvents";

export const dynamic = "force-dynamic";

async function safeGetEvent(id: string): Promise<EventDTO | null> {
  try {
    return await getEventById(id);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = await safeGetEvent(id);
  if (!event) return { title: "Event not found" };
  return {
    title: event.name,
    description: `${event.name} at ${event.venue} on ${formatEventDateShort(event.eventDate)}. Reserve seats from $${event.ticketPrice}.`,
    openGraph: {
      title: event.name,
      description: event.description || `${event.name} at ${event.venue}`,
      images: [event.imageUrl],
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await safeGetEvent(id);
  if (!event) notFound();

  let related: EventDTO[] = [];
  try {
    const [sameCategory, upcoming] = await Promise.all([
      searchEvents({
        category: event.category,
        includePast: false,
        sort: "date_asc",
      }),
      listEvents({ includePast: false }),
    ]);

    const seen = new Set<string>([event.id]);
    for (const candidate of [...sameCategory, ...upcoming]) {
      if (related.length >= 3) break;
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      related.push(candidate);
    }
  } catch {
    related = [];
  }

  const meta = CATEGORY_META[event.category];
  const bookedPct =
    event.totalSeats > 0
      ? Math.round((event.seatsBooked / event.totalSeats) * 100)
      : 0;

  const facts = [
    { icon: CalendarDays, label: "Date", value: formatEventDateShort(event.eventDate) },
    { icon: MapPin, label: "Venue", value: `${event.venue}${event.city ? `, ${event.city}` : ""}` },
    { icon: Users, label: "Capacity", value: `${event.totalSeats.toLocaleString()} seats` },
    { icon: Hash, label: "Event code", value: event.eventCode },
  ];

  return (
    <div className="relative isolate mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="event-detail-aura pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[650px]"
        style={{ background: `radial-gradient(ellipse at 50% 45%, rgba(${meta.glowRgb}, 0.3), transparent 66%)` }}
      />
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-semibold text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All events
        </Link>
        <span className="text-subtle">/</span>
        <Link
          href={`/?category=${event.category}`}
          className="font-semibold text-ink-muted transition-colors hover:text-ink"
        >
          {meta.plural}
        </Link>
        <span className="text-subtle">/</span>
        <span className="truncate font-mono text-[11px] text-subtle">
          {event.eventCode}
        </span>
      </nav>

      {/* Hero */}
      <div className="relative mt-4 overflow-hidden rounded-[26px] bg-action">
        <div className="relative aspect-[16/9] w-full sm:aspect-[21/9]">
          <Image
            src={event.imageUrl}
            alt={event.name}
            fill
            priority
            sizes="100vw"
            className={`object-cover ${event.isPast ? "grayscale-[35%]" : ""}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E18]/92 via-[#0B0E18]/45 to-[#0B0E18]/10" />
        </div>

        <div className="absolute inset-x-0 bottom-0 px-6 pb-6 sm:px-9 sm:pb-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/25 bg-white/12 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-md">
              {meta.label}
            </span>
            {event.featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-white">
                <Sparkles className="h-3 w-3" />
                Editor&apos;s pick
              </span>
            )}
            {event.isPast && (
              <span className="rounded-full bg-black/50 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-md">
                Past event
              </span>
            )}
            {!event.isPast && event.isSoldOut && (
              <span className="rounded-full bg-[#9F1239] px-2.5 py-1 text-[10.5px] font-bold text-white">
                Sold out
              </span>
            )}
          </div>

          <h1 className="display mt-3 max-w-3xl text-[38px] leading-[1.02] text-white sm:text-[50px] lg:text-[56px]">
            {event.name}
          </h1>

          <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatEventDateShort(event.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {event.venue}
              {event.city ? ` · ${event.city}` : ""}
            </span>
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="mt-9 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">
              About this event
            </h2>
            <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
              {event.description ||
                `Join us for ${event.name} at ${event.venue}. Doors open shortly before the scheduled start — please arrive early to allow time for entry and seating.`}
            </p>
          </section>

          <section className="mt-8">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">
              Good to know
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {facts.map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-line bg-surface p-4"
                >
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">
                    <Icon className="h-3.5 w-3.5 text-accent-text" />
                    {label}
                  </dt>
                  <dd className="mt-1.5 text-[13.5px] font-semibold leading-snug text-ink">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-8">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">
                Seating
              </h2>
              <span className="text-[11.5px] font-semibold tabular-nums text-ink-muted">
                {event.seatsBooked.toLocaleString()} of{" "}
                {event.totalSeats.toLocaleString()} reserved
              </span>
            </div>
            <div className="mt-3 rounded-2xl border border-line bg-surface p-5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-line-soft">
                <div
                  className="h-full rounded-full bg-action transition-all duration-700"
                  style={{ width: `${Math.min(100, Math.max(0, bookedPct))}%` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-[12px]">
                <span className="text-ink-muted">
                  <strong className="font-bold tabular-nums text-ink">
                    {event.seatsAvailable.toLocaleString()}
                  </strong>{" "}
                  seats still available
                </span>
                <span className="inline-flex items-center gap-1.5 text-subtle">
                  <Clock className="h-3.5 w-3.5" />
                  Live inventory
                </span>
              </div>
            </div>
          </section>

          <div className="mt-8 rounded-2xl border border-line bg-surface-muted p-5">
            <p className="text-[12.5px] leading-relaxed text-ink-muted">
              <strong className="font-semibold text-ink">
                Cancellation policy.
              </strong>{" "}
              You can cancel any confirmed booking from My bookings up until the
              event&apos;s scheduled start time. Your seats are returned to the
              venue instantly and the booking is marked as cancelled.
            </p>
          </div>
        </div>

        <EventBookingPanel event={event} />
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2 className="display text-[28px] leading-tight text-ink">
                You may also like
              </h2>
              <p className="mt-1 text-[12.5px] text-ink-muted">
                More {meta.plural.toLowerCase()} and hand-picked events coming up
              </p>
            </div>
            <Link
              href={`/?category=${event.category}`}
              className="hidden shrink-0 text-[12px] font-semibold text-ink underline decoration-accent underline-offset-4 hover:text-accent-text sm:block"
            >
              View all {meta.plural.toLowerCase()}
            </Link>
          </div>
          <div className="mt-6">
            <RelatedEvents events={related} />
          </div>
        </section>
      )}
    </div>
  );
}
