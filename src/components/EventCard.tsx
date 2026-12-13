"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, MapPin, Ticket } from "lucide-react";
import {
  CATEGORY_META,
  formatCurrency,
  formatDateTile,
  formatEventDateShort,
  type EventDTO,
} from "@/lib/types";
import { staggerItem } from "@/components/Motion";
import { CategoryMotion } from "@/components/CategoryMotion";
import type { EventCategory } from "@/lib/types";

interface EventCardProps {
  event: EventDTO;
  onBookClick: (event: EventDTO) => void;
  onHoverCategory?: (category: EventCategory | null) => void;
}

export function EventCard({ event, onBookClick, onHoverCategory }: EventCardProps) {
  const meta = CATEGORY_META[event.category];
  const dateTile = formatDateTile(event.eventDate);
  const isLowInventory =
    !event.isPast && !event.isSoldOut && event.seatsAvailable <= 15;
  const remainingPct =
    event.totalSeats > 0
      ? Math.min(
          100,
          Math.round((event.seatsAvailable / event.totalSeats) * 100)
        )
      : 0;

  return (
    <motion.article
      variants={staggerItem}
      data-category={event.category}
      style={{ "--event-glow": meta.glowRgb } as React.CSSProperties}
      onMouseEnter={() => onHoverCategory?.(event.category)}
      onMouseLeave={() => onHoverCategory?.(null)}
      onFocus={() => onHoverCategory?.(event.category)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onHoverCategory?.(null);
      }}
      className={`event-card group flex flex-col overflow-hidden rounded-[20px] border border-line bg-surface transition-all duration-300 ${
        event.isPast
          ? "opacity-85"
          : "shadow-[0_1px_2px_rgba(17,19,31,0.04)] hover:-translate-y-1 hover:border-line hover:shadow-[0_22px_44px_-16px_rgba(17,19,31,0.18)]"
      }`}
    >
      <Link
        href={`/events/${event.id}`}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#1B1F2E]"
        aria-label={`View ${event.name}`}
      >
        <Image
          src={event.imageUrl}
          alt={event.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className={`object-cover transition-transform duration-[700ms] ease-out ${
            event.isPast ? "grayscale-[35%]" : "group-hover:scale-[1.045]"
          }`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E1120]/55 via-transparent to-[#0E1120]/10" />
        <div className="category-image-blend pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="category-motion pointer-events-none absolute bottom-3.5 right-3.5 z-10" aria-hidden="true">
          <CategoryMotion category={event.category} />
        </div>

        <div className="event-date-tile absolute left-3.5 top-3.5 overflow-hidden rounded-xl border border-white/50 bg-white/95 text-center shadow-sm backdrop-blur-sm">
          <div className="px-3 pt-1 text-[9.5px] font-bold leading-none tracking-[0.12em] text-accent-text">
            {dateTile.month}
          </div>
          <div className="px-3 pb-1 pt-0.5 text-[17px] font-extrabold leading-none tabular-nums text-ink">
            {dateTile.day}
          </div>
        </div>

        {event.isPast ? (
          <span className="absolute right-3.5 top-3.5 rounded-full bg-action/85 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-sm">
            Past event
          </span>
        ) : event.isSoldOut ? (
          <span className="absolute right-3.5 top-3.5 rounded-full bg-[#9F1239] px-2.5 py-1 text-[10.5px] font-bold text-white shadow-sm">
            Sold out
          </span>
        ) : isLowInventory ? (
          <span className="absolute right-3.5 top-3.5 rounded-full border border-gold/45 bg-gold-bg/96 px-2.5 py-1 text-[10.5px] font-bold tabular-nums text-gold shadow-sm backdrop-blur-sm">
            {event.seatsAvailable} left
          </span>
        ) : null}

        <span className="absolute bottom-3.5 left-3.5 rounded-full border border-white/25 bg-black/35 px-2.5 py-1 text-[10.5px] font-semibold text-white/95 backdrop-blur-md">
          {meta.label}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${meta.badgeClass}`}
          >
            {meta.plural}
          </span>
          <span className="font-mono text-[10.5px] font-medium tracking-tight text-subtle">
            {event.eventCode}
          </span>
        </div>

        <Link href={`/events/${event.id}`} className="group/title">
          <h3 className="flex items-start justify-between gap-2 text-[17px] font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover/title:text-accent-text">
            <span className="line-clamp-1">{event.name}</span>
            <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-subtle transition-all group-hover/title:translate-x-0.5 group-hover/title:-translate-y-0.5 group-hover/title:text-accent-text" />
          </h3>
        </Link>

        <div className="mt-2.5 space-y-1.5 text-[12.5px] text-ink-muted">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-subtle" />
            <span className="truncate">
              {formatEventDateShort(event.eventDate)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" />
            <span className="truncate">
              {event.venue}
              {event.city ? ` · ${event.city}` : ""}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-muted">
              <Ticket className="h-3.5 w-3.5 text-subtle" />
              {event.isSoldOut ? (
                <span className="font-semibold text-error">
                  0 seats remaining
                </span>
              ) : (
                <span className="tabular-nums">
                  <strong className="font-semibold text-ink">
                    {event.seatsAvailable.toLocaleString()}
                  </strong>{" "}
                  of {event.totalSeats.toLocaleString()} seats left
                </span>
              )}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line-soft">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                event.isPast
                  ? "bg-subtle"
                  : event.isSoldOut
                    ? "bg-[#9F1239]"
                    : isLowInventory
                      ? "bg-[#C2831C]"
                      : "bg-[#1B7F4F]"
              }`}
              style={{
                width: `${event.isSoldOut ? 0 : Math.max(4, remainingPct)}%`,
              }}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line-soft pt-4">
          <div className="flex flex-col">
            <span className="text-[19px] font-extrabold tracking-tight tabular-nums text-ink">
              {formatCurrency(event.ticketPrice)}
            </span>
            <span className="text-[10.5px] font-medium text-subtle">
              per ticket · no booking fee
            </span>
          </div>

          <button
            type="button"
            disabled={!event.canBook}
            onClick={() => onBookClick(event)}
            className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold transition-all ${
              event.canBook
                ? "bg-accent text-white shadow-[0_6px_16px_-6px_rgba(232,82,46,0.6)] hover:bg-accent-hover active:scale-[0.98]"
                : "cursor-not-allowed border border-line bg-surface-muted text-subtle"
            }`}
          >
            {event.isPast
              ? "Ended"
              : event.isSoldOut
                ? "Sold out"
                : "Book tickets"}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
