"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CalendarClock,
  RotateCcw,
  Ticket,
  TicketX,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BookingModal } from "@/components/BookingModal";
import { formatCurrencyExact, type EventDTO } from "@/lib/types";

/**
 * Sticky reservation panel for the event detail page. Keeps the authoritative
 * seat count in local state so a completed booking is reflected immediately.
 */
export function EventBookingPanel({ event }: { event: EventDTO }) {
  const { user, openAuthModal } = useAuth();
  const router = useRouter();
  const [currentEvent, setCurrentEvent] = useState<EventDTO>(event);
  const [modalOpen, setModalOpen] = useState(false);

  const remainingPct =
    currentEvent.totalSeats > 0
      ? Math.round(
          (currentEvent.seatsAvailable / currentEvent.totalSeats) * 100
        )
      : 0;

  function startBooking() {
    if (!currentEvent.canBook) return;
    if (!user) {
      openAuthModal({
        mode: "login",
        message: `Sign in to reserve seats for ${currentEvent.name}.`,
        onSuccess: () => setModalOpen(true),
      });
      return;
    }
    setModalOpen(true);
  }

  return (
    <>
      <aside className="lg:sticky lg:top-24">
        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_20px_50px_-28px_rgba(17,19,31,0.35)]">
          <div className="border-b border-line-soft px-6 pb-5 pt-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">
              From
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[34px] font-extrabold leading-none tracking-tight tabular-nums text-ink">
                {formatCurrencyExact(currentEvent.ticketPrice)}
              </span>
              <span className="text-xs font-medium text-subtle">
                per ticket
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-subtle">
              No extra booking fees · no online payment
            </p>
          </div>

          <div className="px-6 py-5">
            <div className="flex items-center justify-between text-[12px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-ink">
                <Users className="h-3.5 w-3.5 text-subtle" />
                Availability
              </span>
              <span
                className={`tabular-nums ${
                  currentEvent.isSoldOut ? "text-error" : "text-ink-muted"
                }`}
              >
                {currentEvent.seatsAvailable.toLocaleString()} /{" "}
                {currentEvent.totalSeats.toLocaleString()}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line-soft">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  currentEvent.isSoldOut
                    ? "bg-[#9F1239]"
                    : currentEvent.seatsAvailable <= 15
                      ? "bg-[#C2831C]"
                      : "bg-[#1B7F4F]"
                }`}
                style={{
                  width: `${currentEvent.isSoldOut ? 0 : Math.max(4, remainingPct)}%`,
                }}
              />
            </div>

            {!currentEvent.isPast && !currentEvent.isSoldOut && (
              <p className="mt-2.5 text-[11.5px] text-ink-muted">
                {currentEvent.seatsAvailable <= 15 ? (
                  <span className="font-semibold text-gold">
                    Selling fast — only {currentEvent.seatsAvailable} left
                  </span>
                ) : (
                  "Good availability right now"
                )}
              </p>
            )}

            <button
              type="button"
              disabled={!currentEvent.canBook}
              onClick={startBooking}
              className={`mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-bold transition-all ${
                currentEvent.canBook
                  ? "bg-accent text-white shadow-[0_12px_28px_-12px_rgba(232,82,46,0.9)] hover:bg-accent-hover active:scale-[0.99]"
                  : "cursor-not-allowed border border-line bg-surface-muted text-subtle"
              }`}
            >
              {currentEvent.isPast ? (
                <>
                  <TicketX className="h-4 w-4" />
                  Event has ended
                </>
              ) : currentEvent.isSoldOut ? (
                <>
                  <TicketX className="h-4 w-4" />
                  Sold out
                </>
              ) : (
                <>
                  <Ticket className="h-4 w-4" />
                  Reserve tickets
                </>
              )}
            </button>

            <p className="mt-3 text-center text-[11px] text-subtle">
              {user ? "Instant confirmation" : "Sign in required to book"}
            </p>
          </div>

          <div className="space-y-2.5 border-t border-line-soft bg-canvas/70 px-6 py-5 text-[11.5px] text-ink-muted">
            <p className="flex items-start gap-2">
              <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              Free cancellation until the event starts
            </p>
            <p className="flex items-start gap-2">
              <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              Price locked at checkout, no surprises
            </p>
            <p className="flex items-start gap-2">
              <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              Digital pass available in your account
            </p>
          </div>
        </div>
      </aside>

      <BookingModal
        key={`detail-${currentEvent.id}-${modalOpen ? "open" : "closed"}`}
        event={modalOpen ? currentEvent : null}
        onClose={() => setModalOpen(false)}
        onBooked={(updated) => {
          setCurrentEvent(updated);
          router.refresh();
        }}
      />
    </>
  );
}
