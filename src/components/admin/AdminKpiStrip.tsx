"use client";

import { CalendarClock, DollarSign, Ticket, Users } from "lucide-react";
import { formatCurrencyExact, type AdminStatsDTO } from "@/lib/types";

export function AdminKpiStrip({ stats }: { stats: AdminStatsDTO | null }) {
  return (
    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-line-soft bg-surface p-5">
        <div className="flex items-center justify-between text-ink-muted">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Upcoming Events
          </span>
          <CalendarClock className="h-4 w-4 text-accent-text" />
        </div>
        <p className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums text-ink">
          {stats ? stats.upcomingEvents : "—"}
        </p>
        <p className="mt-1 text-xs tabular-nums text-subtle">
          {stats
            ? `${stats.soldOutEvents} sold out · ${stats.totalEvents} total`
            : "Loading..."}
        </p>
      </div>

      <div className="rounded-2xl border border-line-soft bg-surface p-5">
        <div className="flex items-center justify-between text-ink-muted">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Tickets Sold
          </span>
          <Ticket className="h-4 w-4 text-success" />
        </div>
        <p className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums text-ink">
          {stats ? stats.totalTicketsSold.toLocaleString() : "—"}
        </p>
        <p className="mt-1 text-xs tabular-nums text-subtle">
          {stats
            ? `${stats.confirmedBookings} confirmed · ${stats.cancelledBookings} cancelled`
            : "Loading..."}
        </p>
      </div>

      <div className="rounded-2xl border border-line-soft bg-surface p-5">
        <div className="flex items-center justify-between text-ink-muted">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Seats Remaining
          </span>
          <Users className="h-4 w-4 text-blue-text" />
        </div>
        <p className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums text-ink">
          {stats ? stats.totalSeatsRemaining.toLocaleString() : "—"}
        </p>
        <p className="mt-1 text-xs text-subtle">Across active upcoming shows</p>
      </div>

      <div className="rounded-2xl border border-line-soft bg-surface p-5">
        <div className="flex items-center justify-between text-ink-muted">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Confirmed Revenue
          </span>
          <DollarSign className="h-4 w-4 text-success" />
        </div>
        <p className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums text-ink">
          {stats ? formatCurrencyExact(stats.grossRevenue) : "—"}
        </p>
        <p className="mt-1 text-xs text-subtle">Locked at booking-time price</p>
      </div>
    </div>
  );
}
