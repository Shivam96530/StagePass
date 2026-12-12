"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Ticket,
  X,
  ArrowRight,
  Lock,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  CATEGORY_META,
  formatCurrencyExact,
  formatEventDateShort,
  type BookingDTO,
  type EventDTO,
} from "@/lib/types";

interface BookingModalProps {
  event: EventDTO | null;
  onClose: () => void;
  onBooked: (updatedEvent: EventDTO, booking: BookingDTO) => void;
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const { user, authFetch, openAuthModal, refreshBookingCount, notify } =
    useAuth();

  const [ticketsInput, setTicketsInput] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<BookingDTO | null>(null);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const meta = CATEGORY_META[event.category];
  const parsedQty = Number(ticketsInput);
  const isWholePositive =
    ticketsInput.trim() !== "" &&
    Number.isFinite(parsedQty) &&
    Number.isInteger(parsedQty) &&
    parsedQty >= 1;
  const exceedsSeats = isWholePositive && parsedQty > event.seatsAvailable;
  const safeDisplayQty = isWholePositive ? parsedQty : 0;
  const computedTotal = Number(
    ((event.ticketPriceCents * safeDisplayQty) / 100).toFixed(2)
  );

  function stepQuantity(delta: number) {
    if (!event) return;
    setError(null);
    const current = isWholePositive ? parsedQty : 1;
    const next = Math.max(1, Math.min(event.seatsAvailable, current + delta));
    setTicketsInput(String(next));
  }

  async function handleConfirm() {
    if (!event) return;
    if (!user) {
      openAuthModal({
        mode: "login",
        message: `Sign in to reserve tickets for ${event.name}.`,
      });
      return;
    }

    if (!isWholePositive) {
      setError("Please enter a whole number of at least 1 ticket.");
      return;
    }
    if (parsedQty > event.seatsAvailable) {
      setError(
        `Only ${event.seatsAvailable} seat${event.seatsAvailable === 1 ? "" : "s"} remaining for this event.`
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/events/${event.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets: parsedQty }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to complete booking.");
        return;
      }

      setConfirmed(data.booking);
      onBooked(data.event, data.booking);
      void refreshBookingCount();
      notify(
        "success",
        `Booked ${data.booking.tickets} pass${data.booking.tickets === 1 ? "" : "es"} · Ref ${data.booking.bookingRef}`
      );
    } catch {
      setError("Network error while booking tickets. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141824]/60 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="animate-modal-in relative w-full max-w-xl rounded-3xl bg-surface border border-line-soft shadow-[0_28px_80px_rgba(20,24,36,0.28)] overflow-hidden my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="on-image-ink absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-ink flex items-center justify-center shadow-sm transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {confirmed ? (
          /* Confirmed digital ticket stub */
          <div className="p-7 sm:p-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-success-bg border border-success-line px-3 py-1 text-xs font-bold text-success">
              <CheckCircle2 className="w-4 h-4" />
              Booking Confirmed
            </div>
            <h2
              id="booking-modal-title"
              className="mt-3 text-2xl font-extrabold tracking-tight text-ink"
            >
              You&apos;re going to {confirmed.event.name}!
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Your seats have been atomically reserved. You can cancel anytime
              before the event begins from My Bookings.
            </p>

            {/* Perforated ticket stub */}
            <div className="mt-6 rounded-2xl border border-line bg-canvas overflow-hidden">
              <div className="p-5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">
                    Booking Reference
                  </p>
                  <p className="font-mono text-lg font-bold text-ink tracking-tight mt-0.5">
                    {confirmed.bookingRef}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-surface border border-line-soft text-ink-muted shrink-0">
                  {confirmed.event.eventCode}
                </span>
              </div>

              <div className="relative border-t border-dashed border-line">
                <span className="absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full bg-surface border border-line" />
                <span className="absolute -right-2.5 -top-2.5 w-5 h-5 rounded-full bg-surface border border-line" />
              </div>

              <div className="p-5 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-ink-muted">Date &amp; Time</span>
                  <span className="font-semibold text-ink text-right">
                    {formatEventDateShort(confirmed.event.eventDate)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-ink-muted">Venue</span>
                  <span className="font-semibold text-ink text-right">
                    {confirmed.event.venue}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-ink-muted">Passes</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {confirmed.tickets} × {formatCurrencyExact(confirmed.unitPrice)}
                  </span>
                </div>
                <div className="pt-3 border-t border-line-soft flex justify-between items-baseline">
                  <span className="font-bold text-ink">Reservation Total</span>
                  <span className="text-2xl font-extrabold text-ink tabular-nums">
                    {formatCurrencyExact(confirmed.totalPrice)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-full border border-line bg-surface hover:bg-surface-muted text-sm font-semibold text-ink transition-colors"
              >
                Keep Browsing
              </button>
              <Link
                href="/bookings"
                onClick={onClose}
                className="flex-1 h-11 rounded-full bg-action hover:bg-action-hover text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                View My Bookings
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          /* Selection & summary view */
          <div>
            <div className="relative h-48 sm:h-56 w-full bg-[#141824]">
              <Image
                src={event.imageUrl}
                alt={event.name}
                fill
                sizes="(max-width: 640px) 100vw, 576px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141824]/80 via-[#141824]/25 to-transparent" />
              <div className="absolute bottom-4 left-6 right-12">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono text-[11px] font-medium text-white/85 bg-black/35 backdrop-blur-sm px-2 py-0.5 rounded-full">
                    {event.eventCode}
                  </span>
                </div>
                <h2
                  id="booking-modal-title"
                  className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight"
                >
                  {event.name}
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-ink-muted">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-accent-text shrink-0 mt-0.5" />
                  <span className="font-medium text-ink">
                    {formatEventDateShort(event.eventDate)}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-accent-text shrink-0 mt-0.5" />
                  <span className="font-medium text-ink">
                    {event.venue}
                    {event.city ? `, ${event.city}` : ""}
                  </span>
                </div>
              </div>

              {event.description && (
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                  {event.description}
                </p>
              )}

              {/* Selector card */}
              <div className="mt-5 rounded-2xl bg-canvas border border-line-soft p-5">
                {event.isPast ? (
                  <div className="text-center py-2">
                    <p className="text-sm font-bold text-ink">
                      This event has already started
                    </p>
                    <p className="text-xs text-ink-muted mt-1">
                      Ticket bookings are automatically locked once the scheduled
                      start time passes.
                    </p>
                  </div>
                ) : event.isSoldOut ? (
                  <div className="text-center py-2">
                    <p className="text-sm font-bold text-error">
                      Sold Out — 0 seats remaining
                    </p>
                    <p className="text-xs text-ink-muted mt-1">
                      Check back if passes are cancelled or the organizer adds
                      additional capacity.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-ink">
                          Select Tickets
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5 inline-flex items-center gap-1 tabular-nums">
                          <Ticket className="w-3.5 h-3.5 text-success" />
                          {event.seatsAvailable.toLocaleString()} seats available ·{" "}
                          {formatCurrencyExact(event.ticketPrice)} each
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stepQuantity(-1)}
                          disabled={!isWholePositive || parsedQty <= 1}
                          aria-label="Decrease ticket quantity"
                          className="w-9 h-9 rounded-full bg-surface border border-line hover:border-accent-text flex items-center justify-center text-ink disabled:opacity-40 transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={event.seatsAvailable}
                          step={1}
                          value={ticketsInput}
                          onChange={(e) => {
                            setError(null);
                            setTicketsInput(e.target.value);
                          }}
                          aria-label="Number of tickets"
                          className="w-16 h-9 rounded-xl bg-surface border border-line text-center font-bold text-sm text-ink tabular-nums focus:border-accent-text focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => stepQuantity(1)}
                          disabled={
                            isWholePositive && parsedQty >= event.seatsAvailable
                          }
                          aria-label="Increase ticket quantity"
                          className="w-9 h-9 rounded-full bg-surface border border-line hover:border-accent-text flex items-center justify-center text-ink disabled:opacity-40 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-line-soft flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-ink-muted tabular-nums">
                          {safeDisplayQty} ticket
                          {safeDisplayQty === 1 ? "" : "s"} ×{" "}
                          {formatCurrencyExact(event.ticketPrice)}
                        </p>
                        <p className="text-[11px] text-subtle mt-0.5">
                          Locked at booking price · Free cancellation before start
                        </p>
                      </div>
                      <span className="text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                        {formatCurrencyExact(computedTotal)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {(error || exceedsSeats) && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl bg-error-bg border border-error-line px-4 py-2.5 text-sm text-error font-medium"
                >
                  {error ??
                    `Not enough seats available. Maximum ${event.seatsAvailable} ticket${event.seatsAvailable === 1 ? "" : "s"}.`}
                </div>
              )}

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 px-5 rounded-full border border-line bg-surface hover:bg-surface-muted text-sm font-semibold text-ink transition-colors"
                >
                  Close
                </button>
                {event.canBook && (
                  <button
                    type="button"
                    disabled={submitting || !isWholePositive || exceedsSeats}
                    onClick={() => void handleConfirm()}
                    className="h-11 px-6 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[0_6px_20px_rgba(232,82,46,0.3)] disabled:opacity-50 transition-all"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : !user ? (
                      <Lock className="w-4 h-4" />
                    ) : null}
                    {!user
                      ? "Sign In to Book"
                      : `Confirm Booking · ${formatCurrencyExact(computedTotal)}`}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
