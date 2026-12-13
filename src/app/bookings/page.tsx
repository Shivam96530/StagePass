"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MapPin,
  Ticket,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  CATEGORY_META,
  formatCurrencyExact,
  formatEventDateShort,
  type BookingDTO,
} from "@/lib/types";

type BookingTab = "all" | "upcoming" | "cancelled" | "past";

export default function MyBookingsPage() {
  const { user, loading: authLoading, authFetch, openAuthModal, refreshBookingCount, notify } =
    useAuth();

  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BookingTab>("all");

  const [cancelTarget, setCancelTarget] = useState<BookingDTO | null>(null);
  const [cancelCount, setCancelCount] = useState(1);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    authFetch("/api/bookings/me", { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setError(data.error || "Failed to load your bookings.");
        } else {
          setError(null);
          setBookings(Array.isArray(data.bookings) ? data.bookings : []);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while fetching bookings.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authFetch, user?.id]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let upcomingTickets = 0;
    let activeSpendCents = 0;
    for (const b of bookings) {
      if (b.status === "confirmed") {
        activeSpendCents += b.totalPriceCents;
        if (!b.event.isPast) {
          activeCount += 1;
          upcomingTickets += b.tickets;
        }
      }
    }
    return {
      activeCount,
      upcomingTickets,
      activeSpend: Number((activeSpendCents / 100).toFixed(2)),
    };
  }, [bookings]);

  const counts = useMemo(
    () => ({
      all: bookings.length,
      upcoming: bookings.filter(
        (b) => b.status === "confirmed" && !b.event.isPast
      ).length,
      cancelled: bookings.filter((b) => b.status === "cancelled").length,
      past: bookings.filter((b) => b.status === "confirmed" && b.event.isPast)
        .length,
    }),
    [bookings]
  );

  const filtered = useMemo(() => {
    switch (activeTab) {
      case "upcoming":
        return bookings.filter(
          (b) => b.status === "confirmed" && !b.event.isPast
        );
      case "cancelled":
        return bookings.filter((b) => b.status === "cancelled");
      case "past":
        return bookings.filter(
          (b) => b.status === "confirmed" && b.event.isPast
        );
      case "all":
      default:
        return bookings;
    }
  }, [activeTab, bookings]);

  async function confirmCancel() {
    if (!cancelTarget) return;
    if (
      !Number.isInteger(cancelCount) ||
      cancelCount < 1 ||
      cancelCount > cancelTarget.tickets
    ) {
      setCancelError(
        `Enter a whole number between 1 and ${cancelTarget.tickets}.`
      );
      return;
    }

    setCancelling(true);
    setCancelError(null);
    try {
      const res = await authFetch(`/api/bookings/${cancelTarget.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ tickets: cancelCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCancelError(data.error || "Unable to cancel booking.");
        return;
      }

      setBookings((prev) =>
        prev.map((item) => (item.id === cancelTarget.id ? data.booking : item))
      );
      setCancelTarget(null);
      void refreshBookingCount();
      notify(
        "success",
        data.message ||
          `Cancelled ${data.restoredSeats} seat${data.restoredSeats === 1 ? "" : "s"} on ${data.booking.bookingRef}.`
      );
    } catch {
      setCancelError("Network error while cancelling booking.");
    } finally {
      setCancelling(false);
    }
  }

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="h-9 w-56 rounded-xl bg-line-soft animate-pulse" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-36 rounded-2xl bg-surface border border-line-soft animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="rounded-3xl bg-surface border border-line-soft p-10 shadow-[0_12px_40px_rgba(20,24,36,0.06)]">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-warm-bg border border-accent/35 flex items-center justify-center text-accent-text">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">
            Sign in to view your bookings
          </h1>
          <p className="mt-2 text-sm text-ink-muted leading-relaxed">
            Your digital passes, locked checkout totals, and instant
            pre-event cancellations are protected by JWT authentication.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal({ mode: "login" })}
              className="h-11 px-6 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal({ mode: "register" })}
              className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-muted text-ink text-sm font-semibold transition-colors"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-text">
            Your Digital Passes
          </p>
          <h1 className="display mt-1 text-4xl sm:text-5xl text-ink">
            My bookings
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Signed in as <strong className="text-ink">{user.email}</strong>
            . Confirmed upcoming bookings can be cancelled anytime before event
            start.
          </p>
        </div>

        <Link
          href="/"
          className="h-10 px-5 rounded-full bg-action hover:bg-action-hover text-white text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap transition-colors"
        >
          Browse Events
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Concise summary strip */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Active Upcoming Passes
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {stats.activeCount}
          </p>
        </div>
        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Upcoming Tickets Held
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {stats.upcomingTickets}
          </p>
        </div>
        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Confirmed Order Total
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {formatCurrencyExact(stats.activeSpend)}
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="mt-8 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { key: "all", label: "All Bookings" },
            { key: "upcoming", label: "Upcoming" },
            { key: "cancelled", label: "Cancelled" },
            { key: "past", label: "Past" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`h-9 px-4 rounded-full text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.key
                ? "bg-action text-white"
                : "bg-surface border border-line-soft text-ink-muted hover:text-ink"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-xs font-bold tabular-nums ${
                activeTab === tab.key ? "text-white/75" : "text-subtle"
              }`}
            >
              {counts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl bg-error-bg border border-error-line px-5 py-3.5 text-sm font-medium text-error"
        >
          {error}
        </div>
      )}

      {/* Boarding-pass list */}
      <div className="mt-6 space-y-4">
        {loading ? (
          [0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-40 rounded-2xl bg-surface border border-line-soft animate-pulse"
            />
          ))
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl bg-surface border border-line-soft py-16 px-6 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-surface-muted flex items-center justify-center text-ink-muted">
              <Ticket className="w-5 h-5" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-ink">
              {activeTab === "all"
                ? "No bookings yet"
                : `No ${activeTab} bookings`}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {activeTab === "all"
                ? "Explore upcoming live events and reserve your first seat."
                : "Switch tabs to inspect your other reservation records."}
            </p>
            {activeTab === "all" && (
              <Link
                href="/"
                className="mt-5 h-10 px-5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold inline-flex items-center transition-colors"
              >
                Explore Events
              </Link>
            )}
          </div>
        ) : (
          filtered.map((booking) => {
            const meta = CATEGORY_META[booking.event.category];
            const isCancelled = booking.status === "cancelled";
            const isPast = booking.event.isPast;

            return (
              <article
                key={booking.id}
                className={`rounded-2xl bg-surface border border-line-soft overflow-hidden shadow-[0_2px_12px_rgba(20,24,36,0.03)] flex flex-col md:flex-row transition-opacity ${
                  isCancelled ? "opacity-75" : ""
                }`}
              >
                {/* Thumbnail */}
                <div className="relative w-full md:w-52 h-40 md:h-auto shrink-0 bg-[#141824]">
                  <Image
                    src={booking.event.imageUrl}
                    alt={booking.event.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 208px"
                    className={`object-cover ${
                      isCancelled || isPast ? "grayscale-[55%]" : ""
                    }`}
                  />
                  <span
                    className={`absolute top-3 left-3 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {/* Main info */}
                <div className="flex-1 p-5 sm:p-6 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isCancelled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-neutral-bg border border-line px-2.5 py-0.5 text-[11px] font-bold text-ink-muted">
                          <XCircle className="w-3.5 h-3.5" />
                          Cancelled
                        </span>
                      ) : isPast ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-neutral-bg border border-line px-2.5 py-0.5 text-[11px] font-bold text-ink-muted">
                          <Clock className="w-3.5 h-3.5" />
                          Attended · Past
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-bg border border-success-line px-2.5 py-0.5 text-[11px] font-bold text-success">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Confirmed
                        </span>
                      )}

                      <span className="font-mono text-xs font-semibold text-ink bg-surface-muted px-2 py-0.5 rounded-md">
                        {booking.bookingRef}
                      </span>
                      <span className="font-mono text-[11px] text-subtle">
                        {booking.event.eventCode}
                      </span>
                    </div>

                    <h2 className="mt-2.5 text-xl font-bold tracking-tight text-ink">
                      {booking.event.name}
                    </h2>

                    <div className="mt-2.5 flex flex-col sm:flex-row sm:flex-wrap gap-y-1.5 gap-x-5 text-[13px] text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-subtle shrink-0" />
                        {formatEventDateShort(booking.event.eventDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-subtle shrink-0" />
                        {booking.event.venue}
                        {booking.event.city ? ` · ${booking.event.city}` : ""}
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-xs text-subtle">
                    Booked on {formatEventDateShort(booking.bookedAt)}
                    {booking.cancelledAt
                      ? ` · Cancelled on ${formatEventDateShort(booking.cancelledAt)}`
                      : ""}
                  </p>
                </div>

                {/* Perforated stub divider */}
                <div className="relative hidden md:flex flex-col items-center justify-center">
                  <div className="h-full border-l border-dashed border-line" />
                  <span className="absolute -top-2.5 w-5 h-5 rounded-full bg-canvas border border-line-soft" />
                  <span className="absolute -bottom-2.5 w-5 h-5 rounded-full bg-canvas border border-line-soft" />
                </div>

                {/* Stub pricing + Cancel CTA */}
                <div className="border-t md:border-t-0 border-dashed border-line bg-canvas/65 p-5 sm:p-6 md:w-56 shrink-0 flex flex-row md:flex-col items-center md:items-end justify-between gap-4">
                  <div className="md:text-right">
                    <p className="text-xs font-medium text-ink-muted tabular-nums">
                      {booking.tickets} ticket{booking.tickets === 1 ? "" : "s"}{" "}
                      × {formatCurrencyExact(booking.unitPrice)}
                    </p>
                    <p
                      className={`mt-0.5 text-2xl font-extrabold tracking-tight tabular-nums ${
                        isCancelled
                          ? "text-subtle line-through"
                          : "text-ink"
                      }`}
                    >
                      {formatCurrencyExact(booking.totalPrice)}
                    </p>
                  </div>

                  {booking.canCancel ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelError(null);
                        setCancelCount(booking.tickets);
                        setCancelTarget(booking);
                      }}
                      className="h-9 px-4 rounded-full border border-error-line bg-surface hover:bg-error-bg text-xs font-bold text-error whitespace-nowrap transition-colors"
                    >
                      Cancel Booking
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-subtle bg-surface-muted/80 px-3 py-1.5 rounded-full whitespace-nowrap">
                      {booking.cancelDisabledReason}
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Cancel confirmation dialog */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141824]/55 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !cancelling) {
              setCancelTarget(null);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
        >
          <div className="animate-modal-in relative w-full max-w-md rounded-3xl bg-surface border border-line-soft shadow-[0_24px_70px_rgba(20,24,36,0.22)] p-7">
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setCancelTarget(null)}
              aria-label="Close confirmation"
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-surface-muted"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-11 h-11 rounded-2xl bg-error-bg border border-error-line flex items-center justify-center text-error">
              <AlertTriangle className="w-5 h-5" />
            </div>

            <h2
              id="cancel-dialog-title"
              className="mt-4 text-xl font-extrabold tracking-tight text-ink"
            >
              Cancel this booking?
            </h2>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              {cancelCount < cancelTarget.tickets ? (
                <>
                  This will cancel{" "}
                  <strong className="text-ink">
                    {cancelCount} of {cancelTarget.tickets} tickets
                  </strong>{" "}
                  on{" "}
                  <span className="font-mono font-semibold text-ink">
                    {cancelTarget.bookingRef}
                  </span>{" "}
                  for <strong className="text-ink">{cancelTarget.event.name}</strong>,
                  returning{" "}
                  <strong className="text-ink">
                    {cancelCount} seat{cancelCount === 1 ? "" : "s"}
                  </strong>{" "}
                  to inventory and keeping{" "}
                  <strong className="text-ink">
                    {cancelTarget.tickets - cancelCount} ticket
                    {cancelTarget.tickets - cancelCount === 1 ? "" : "s"}
                  </strong>{" "}
                  confirmed (
                  {formatCurrencyExact(
                    cancelTarget.unitPrice * (cancelTarget.tickets - cancelCount)
                  )}
                  ).
                </>
              ) : (
                <>
                  This will mark{" "}
                  <span className="font-mono font-semibold text-ink">
                    {cancelTarget.bookingRef}
                  </span>{" "}
                  for <strong className="text-ink">{cancelTarget.event.name}</strong>{" "}
                  as cancelled and immediately return{" "}
                  <strong className="text-ink">
                    {cancelTarget.tickets} seat
                    {cancelTarget.tickets === 1 ? "" : "s"}
                  </strong>{" "}
                  back to available inventory. This action cannot be undone.
                </>
              )}
            </p>

            {cancelTarget.tickets > 1 && (
              <div className="mt-4 rounded-2xl border border-line-soft bg-canvas p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="cancel-tickets-count"
                    className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    Tickets to cancel
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={cancelling || cancelCount <= 1}
                      onClick={() => {
                        setCancelError(null);
                        setCancelCount((c) => Math.max(1, c - 1));
                      }}
                      aria-label="Decrease tickets to cancel"
                      className="h-8 w-8 rounded-lg border border-line bg-surface text-sm font-bold text-ink hover:bg-surface-muted disabled:opacity-40"
                    >
                      -
                    </button>
                    <input
                      id="cancel-tickets-count"
                      type="number"
                      min={1}
                      max={cancelTarget.tickets}
                      step={1}
                      disabled={cancelling}
                      value={cancelCount}
                      onChange={(e) => {
                        setCancelError(null);
                        const val = Number.parseInt(e.target.value, 10);
                        setCancelCount(Number.isNaN(val) ? 1 : val);
                      }}
                      className="h-8 w-14 rounded-lg border border-line bg-surface text-center text-sm font-bold tabular-nums text-ink focus:border-accent-text focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={cancelling || cancelCount >= cancelTarget.tickets}
                      onClick={() => {
                        setCancelError(null);
                        setCancelCount((c) =>
                          Math.min(cancelTarget.tickets, c + 1)
                        );
                      }}
                      aria-label="Increase tickets to cancel"
                      className="h-8 w-8 rounded-lg border border-line bg-surface text-sm font-bold text-ink hover:bg-surface-muted disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            {cancelError && (
              <div
                role="alert"
                className="mt-4 rounded-xl bg-error-bg border border-error-line px-3.5 py-2.5 text-sm font-medium text-error"
              >
                {cancelError}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="h-10 px-4 rounded-full border border-line bg-surface hover:bg-surface-muted text-sm font-semibold text-ink transition-colors"
              >
                Keep Tickets
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void confirmCancel()}
                className="h-10 px-5 rounded-full bg-[#BE123C] hover:bg-[#9F1239] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
              >
                {cancelling && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
