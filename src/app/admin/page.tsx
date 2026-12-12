"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  DollarSign,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Ticket,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  CATEGORY_META,
  EVENT_CATEGORIES,
  IMAGE_PRESETS,
  formatCurrencyExact,
  formatEventDateShort,
  type AdminStatsDTO,
  type EventCategory,
  type EventDTO,
} from "@/lib/types";

interface EventFormState {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city: string;
  category: EventCategory;
  eventDateLocal: string;
  ticketPrice: string;
  seatsAvailable: string;
  imageUrl: string;
  featured: boolean;
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  const local = new Date(date.getTime() - offsetMs);
  return local.toISOString().slice(0, 16);
}

function defaultFutureDatetimeLocal(): string {
  const date = new Date();
  date.setDate(date.getDate() + 21);
  date.setHours(19, 30, 0, 0);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

const EMPTY_FORM: EventFormState = {
  eventCode: "",
  name: "",
  description: "",
  venue: "",
  city: "",
  category: "concert",
  eventDateLocal: defaultFutureDatetimeLocal(),
  ticketPrice: "65.00",
  seatsAvailable: "100",
  imageUrl: "/images/event-jazz.jpg",
  featured: false,
};

export default function AdminDashboardPage() {
  const { user, loading: authLoading, authFetch, openAuthModal, notify } =
    useAuth();

  const [events, setEvents] = useState<EventDTO[]>([]);
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [showPast, setShowPast] = useState(true);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventDTO | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Add Seats modal state
  const [seatsTarget, setSeatsTarget] = useState<EventDTO | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState("50");
  const [addingSeats, setAddingSeats] = useState(false);
  const [seatsError, setSeatsError] = useState<string | null>(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<EventDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === "ADMIN";

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [eventsRes, statsRes] = await Promise.all([
        authFetch("/api/events?includePast=true", { cache: "no-store" }),
        authFetch("/api/admin/stats", { cache: "no-store" }),
      ]);
      const eventsJson = await eventsRes.json();
      const statsJson = await statsRes.json();
      if (!eventsRes.ok) {
        setError(eventsJson.error || "Failed to load events.");
        return;
      }
      setEvents(Array.isArray(eventsJson.events) ? eventsJson.events : []);
      if (statsRes.ok && statsJson.stats) {
        setStats(statsJson.stats);
      }
    } catch {
      setError("Network error while loading admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, [authFetch, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    Promise.all([
      authFetch("/api/events?includePast=true", { cache: "no-store" }).then(
        async (r) => ({ ok: r.ok, json: await r.json() })
      ),
      authFetch("/api/admin/stats", { cache: "no-store" }).then(async (r) => ({
        ok: r.ok,
        json: await r.json(),
      })),
    ])
      .then(([eventsRes, statsRes]) => {
        if (!active) return;
        if (!eventsRes.ok) {
          setError(eventsRes.json.error || "Failed to load events.");
        } else {
          setError(null);
          setEvents(
            Array.isArray(eventsRes.json.events) ? eventsRes.json.events : []
          );
        }
        if (statsRes.ok && statsRes.json.stats) {
          setStats(statsRes.json.stats);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading admin dashboard.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authFetch, isAdmin]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (!showPast && ev.isPast) return false;
      if (!q) return true;
      return (
        ev.name.toLowerCase().includes(q) ||
        ev.eventCode.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q) ||
        ev.city.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q)
      );
    });
  }, [events, search, showPast]);

  function openCreateModal() {
    setEditingEvent(null);
    setForm({
      ...EMPTY_FORM,
      eventDateLocal: defaultFutureDatetimeLocal(),
    });
    setFormError(null);
    setEditorOpen(true);
  }

  function openEditModal(ev: EventDTO) {
    setEditingEvent(ev);
    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      description: ev.description,
      venue: ev.venue,
      city: ev.city,
      category: ev.category,
      eventDateLocal: toDatetimeLocalValue(ev.eventDate),
      ticketPrice: ev.ticketPrice.toFixed(2),
      seatsAvailable: String(ev.seatsAvailable),
      imageUrl: ev.imageUrl,
      featured: ev.featured,
    });
    setFormError(null);
    setEditorOpen(true);
  }

  async function handleSaveEvent(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const priceNum = Number(form.ticketPrice);
    const seatsNum = Number(form.seatsAvailable);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError("Ticket price must be a non-negative number.");
      return;
    }
    if (!Number.isInteger(seatsNum) || seatsNum < 0) {
      setFormError("Seats available must be a whole number of 0 or more.");
      return;
    }
    const parsedDate = new Date(form.eventDateLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setFormError("Please enter a valid event date and time.");
      return;
    }

    const payload = {
      eventCode: form.eventCode.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim(),
      venue: form.venue.trim(),
      city: form.city.trim(),
      category: form.category,
      eventDate: parsedDate.toISOString(),
      ticketPrice: priceNum,
      // A metadata-only edit must not submit a stale seat count from the form.
      ...(editingEvent && seatsNum === editingEvent.seatsAvailable
        ? {}
        : { seatsAvailable: seatsNum }),
      imageUrl: form.imageUrl.trim(),
      featured: form.featured,
    };

    setSaving(true);
    try {
      const endpoint = editingEvent
        ? `/api/events/${editingEvent.id}`
        : "/api/events";
      const method = editingEvent ? "PUT" : "POST";

      const res = await authFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to save event.");
        return;
      }

      setEditorOpen(false);
      notify(
        "success",
        editingEvent
          ? `Updated ${data.event.eventCode} — ${data.event.name}.`
          : `Created ${data.event.eventCode} — ${data.event.name}.`
      );
      void loadData();
    } catch {
      setFormError("Network error while saving event.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSeats(e: React.FormEvent) {
    e.preventDefault();
    if (!seatsTarget) return;
    setSeatsError(null);

    const count = Number(seatsToAdd);
    if (!Number.isInteger(count) || count < 1) {
      setSeatsError("Seat count must be a whole number of at least 1.");
      return;
    }

    setAddingSeats(true);
    try {
      const res = await authFetch(`/api/events/${seatsTarget.id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats: count }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSeatsError(data.error || "Failed to add seats.");
        return;
      }

      setSeatsTarget(null);
      notify(
        "success",
        `Added ${count} seat${count === 1 ? "" : "s"} to ${data.event.name} (${data.event.seatsAvailable} available).`
      );
      void loadData();
    } catch {
      setSeatsError("Network error while adding seats.");
    } finally {
      setAddingSeats(false);
    }
  }

  async function handleDeleteEvent() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/events/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Failed to delete event.");
        return;
      }
      notify("success", `Deleted event ${deleteTarget.eventCode}.`);
      setDeleteTarget(null);
      void loadData();
    } catch {
      notify("error", "Network error while deleting event.");
    } finally {
      setDeleting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="h-10 w-64 rounded-xl bg-line-soft animate-pulse" />
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-surface border border-line-soft animate-pulse"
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
            Admin Sign In Required
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in with an administrator account (use the{" "}
            <strong className="text-ink">Demo Admin</strong> quick-fill
            button) to create, update, delete events, and allocate seat batches.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal({ mode: "login" })}
            className="mt-6 h-11 px-6 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
          >
            Sign In as Admin
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="rounded-3xl bg-surface border border-error-line p-10">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-error-bg flex items-center justify-center text-error">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <p className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-error">
            403 Forbidden
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink">
            Admin privileges required
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Your account (<strong>{user.email}</strong>) has role{" "}
            <code className="font-mono text-xs bg-surface-muted px-1.5 py-0.5 rounded">
              USER
            </code>
            . Event creation, editing, deletion, and seat expansion are
            restricted to administrators.
          </p>
          <Link
            href="/"
            className="mt-6 h-10 px-6 rounded-full bg-action hover:bg-action-hover text-white text-sm font-semibold inline-flex items-center transition-colors"
          >
            Return to Events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-text">
            Organizer Console · Role: Admin
          </p>
          <h1 className="display mt-1 text-4xl sm:text-5xl text-ink">
            Event operations
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Manage unique event codes, pricing, live seat inventory, and show
            schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="h-11 px-5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-bold inline-flex items-center gap-2 self-start sm:self-auto shadow-[0_6px_20px_rgba(232,82,46,0.28)] whitespace-nowrap transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Event
        </button>
      </div>

      {/* KPI Strip */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Upcoming Events
            </span>
            <CalendarClock className="w-4 h-4 text-accent-text" />
          </div>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {stats ? stats.upcomingEvents : "—"}
          </p>
          <p className="mt-1 text-xs text-subtle tabular-nums">
            {stats ? `${stats.soldOutEvents} sold out · ${stats.totalEvents} total` : "Loading..."}
          </p>
        </div>

        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Tickets Sold
            </span>
            <Ticket className="w-4 h-4 text-success" />
          </div>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {stats ? stats.totalTicketsSold.toLocaleString() : "—"}
          </p>
          <p className="mt-1 text-xs text-subtle tabular-nums">
            {stats
              ? `${stats.confirmedBookings} confirmed · ${stats.cancelledBookings} cancelled`
              : "Loading..."}
          </p>
        </div>

        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Seats Remaining
            </span>
            <Users className="w-4 h-4 text-blue-text" />
          </div>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {stats ? stats.totalSeatsRemaining.toLocaleString() : "—"}
          </p>
          <p className="mt-1 text-xs text-subtle">
            Across active upcoming shows
          </p>
        </div>

        <div className="rounded-2xl bg-surface border border-line-soft p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Confirmed Revenue
            </span>
            <DollarSign className="w-4 h-4 text-success" />
          </div>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {stats ? formatCurrencyExact(stats.grossRevenue) : "—"}
          </p>
          <p className="mt-1 text-xs text-subtle">
            Locked at booking-time price
          </p>
        </div>
      </div>

      {/* Table Toolbar */}
      <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by code, name, venue, or category..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-surface border border-line-soft text-sm text-ink placeholder:text-subtle focus:border-accent-text focus:outline-none"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-muted cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showPast}
            onChange={(e) => setShowPast(e.target.checked)}
            className="rounded border-line accent-accent w-4 h-4"
          />
          Include past events
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-2xl bg-error-bg border border-error-line px-5 py-3.5 text-sm font-medium text-error"
        >
          {error}
        </div>
      )}

      {/* Events Table */}
      <div className="mt-5 rounded-2xl bg-surface border border-line-soft shadow-[0_2px_12px_rgba(20,24,36,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-line-soft bg-canvas text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                <th className="py-3.5 px-5">Event</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Date &amp; Venue</th>
                <th className="py-3.5 px-4 text-right">Price</th>
                <th className="py-3.5 px-4">Availability</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-muted">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Loading events...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-muted">
                    No events match your current filter.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const meta = CATEGORY_META[ev.category];
                  return (
                    <tr
                      key={ev.id}
                      className="hover:bg-canvas/75 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <span className="relative block h-9 w-12 shrink-0 overflow-hidden rounded-lg bg-[#141824]">
                            <Image
                              src={ev.imageUrl}
                              alt={ev.name}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-ink truncate max-w-[240px]">
                              {ev.name}
                            </p>
                            <p className="font-mono text-[11px] text-subtle">
                              {ev.eventCode}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-ink-muted">
                        <p className="font-semibold text-ink">
                          {formatEventDateShort(ev.eventDate)}
                        </p>
                        <p className="truncate max-w-[210px] mt-0.5">
                          {ev.venue}
                          {ev.city ? ` · ${ev.city}` : ""}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-ink tabular-nums whitespace-nowrap">
                        {formatCurrencyExact(ev.ticketPrice)}
                      </td>

                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        <span className="font-bold text-ink">
                          {ev.seatsAvailable.toLocaleString()}
                        </span>
                        <span className="text-xs text-subtle">
                          {" "}
                          / {ev.totalSeats.toLocaleString()}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {ev.isPast ? (
                          <span className="inline-flex rounded-full bg-neutral-bg border border-line px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                            Past
                          </span>
                        ) : ev.isSoldOut ? (
                          <span className="inline-flex rounded-full bg-error-bg border border-error-line px-2.5 py-0.5 text-[11px] font-bold text-error">
                            Sold Out
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-success-bg border border-success-line px-2.5 py-0.5 text-[11px] font-bold text-success">
                            On Sale
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSeatsTarget(ev);
                              setSeatsToAdd("50");
                              setSeatsError(null);
                            }}
                            className="h-8 px-2.5 rounded-lg border border-line-soft bg-surface hover:bg-success-bg hover:border-success-line hover:text-success text-xs font-semibold text-ink transition-colors"
                          >
                            + Seats
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            aria-label={`Edit ${ev.name}`}
                            className="h-8 w-8 rounded-lg border border-line-soft bg-surface hover:bg-surface-muted text-ink-muted hover:text-ink inline-flex items-center justify-center transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ev)}
                            aria-label={`Delete ${ev.name}`}
                            className="h-8 w-8 rounded-lg border border-line-soft bg-surface hover:bg-error-bg hover:border-error-line text-ink-muted hover:text-error inline-flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Event Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141824]/60 backdrop-blur-sm overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setEditorOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-editor-title"
        >
          <div className="animate-modal-in relative w-full max-w-2xl rounded-3xl bg-surface border border-line-soft shadow-[0_28px_80px_rgba(20,24,36,0.28)] p-6 sm:p-8 my-auto max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditorOpen(false)}
              aria-label="Close editor"
              className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:bg-surface-muted"
            >
              <X className="w-4 h-4" />
            </button>

            <h2
              id="event-editor-title"
              className="text-2xl font-extrabold tracking-tight text-ink"
            >
              {editingEvent ? `Edit ${editingEvent.eventCode}` : "Create New Event"}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Event codes are normalized to uppercase and enforced unique at
              both the service and PostgreSQL constraint layers.
            </p>

            <form onSubmit={handleSaveEvent} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Event Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.eventCode}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        eventCode: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="CON-2026-101"
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm font-semibold text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Event Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="Aurora Strings Live"
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Venue *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.venue}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, venue: e.target.value }))
                    }
                    placeholder="Symphony Hall"
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, city: e.target.value }))
                    }
                    placeholder="New York, NY"
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        category: e.target.value as EventCategory,
                      }))
                    }
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Price (USD) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={form.ticketPrice}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, ticketPrice: e.target.value }))
                    }
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3 text-sm font-semibold tabular-nums text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Seats *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1}
                    value={form.seatsAvailable}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, seatsAvailable: e.target.value }))
                    }
                    className="w-full h-11 rounded-xl border border-line bg-canvas px-3 text-sm font-semibold tabular-nums text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Featured
                  </label>
                  <label className="h-11 px-3 rounded-xl border border-line bg-canvas flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, featured: e.target.checked }))
                      }
                      className="accent-[#E8522E] w-4 h-4"
                    />
                    Hero Pick
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                  Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.eventDateLocal}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, eventDateLocal: e.target.value }))
                  }
                  className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Describe the program, lineup, doors opening time, and seating style..."
                  className="w-full rounded-xl border border-line bg-canvas p-3.5 text-sm text-ink focus:bg-surface focus:border-accent-text focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                  Cover Artwork
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, imageUrl: preset.url }))
                      }
                      className={`relative aspect-[16/10] overflow-hidden rounded-xl border-2 transition-all ${
                        form.imageUrl === preset.url
                          ? "border-accent ring-2 ring-accent/30"
                          : "border-transparent opacity-80 hover:opacity-100"
                      }`}
                      title={preset.label}
                    >
                      <Image
                        src={preset.url}
                        alt={preset.label}
                        fill
                        sizes="(max-width: 640px) 25vw, 140px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-error-bg border border-error-line px-4 py-2.5 text-sm font-medium text-error"
                >
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditorOpen(false)}
                  className="h-11 px-5 rounded-full border border-line bg-surface hover:bg-surface-muted text-sm font-semibold text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 px-6 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingEvent ? "Save Changes" : "Publish Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Seats Modal */}
      {seatsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141824]/55 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !addingSeats) {
              setSeatsTarget(null);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-seats-title"
        >
          <div className="animate-modal-in relative w-full max-w-md rounded-3xl bg-surface border border-line-soft shadow-[0_24px_70px_rgba(20,24,36,0.22)] p-7">
            <button
              type="button"
              disabled={addingSeats}
              onClick={() => setSeatsTarget(null)}
              aria-label="Close dialog"
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-surface-muted"
            >
              <X className="w-4 h-4" />
            </button>

            <p className="font-mono text-xs font-semibold text-accent-text">
              {seatsTarget.eventCode}
            </p>
            <h2
              id="add-seats-title"
              className="mt-1 text-xl font-extrabold tracking-tight text-ink"
            >
              Add seats to {seatsTarget.name}
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted tabular-nums">
              Current availability:{" "}
              <strong className="text-ink">
                {seatsTarget.seatsAvailable.toLocaleString()}
              </strong>{" "}
              of {seatsTarget.totalSeats.toLocaleString()} seats.
            </p>

            <form onSubmit={handleAddSeats} className="mt-5">
              <div className="grid grid-cols-4 gap-2 mb-4">
                {[10, 25, 50, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSeatsError(null);
                      setSeatsToAdd(String(preset));
                    }}
                    className={`h-9 rounded-xl text-xs font-bold tabular-nums border transition-colors ${
                      seatsToAdd === String(preset)
                        ? "bg-action border-action text-white"
                        : "bg-canvas border-line text-ink hover:bg-surface-muted"
                    }`}
                  >
                    +{preset}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                Additional Seats
              </label>
              <input
                type="number"
                required
                min={1}
                step={1}
                value={seatsToAdd}
                onChange={(e) => {
                  setSeatsError(null);
                  setSeatsToAdd(e.target.value);
                }}
                className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-base font-bold tabular-nums text-ink focus:bg-surface focus:border-accent-text focus:outline-none"
              />

              {Number.isInteger(Number(seatsToAdd)) &&
                Number(seatsToAdd) >= 1 && (
                  <p className="mt-2.5 text-xs text-success font-semibold tabular-nums">
                    New available count:{" "}
                    {(
                      seatsTarget.seatsAvailable + Number(seatsToAdd)
                    ).toLocaleString()}{" "}
                    seats
                  </p>
                )}

              {seatsError && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl bg-error-bg border border-error-line px-3.5 py-2 text-sm text-error font-medium"
                >
                  {seatsError}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={addingSeats}
                  onClick={() => setSeatsTarget(null)}
                  className="h-10 px-4 rounded-full border border-line bg-surface hover:bg-surface-muted text-sm font-semibold text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="h-10 px-5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {addingSeats && <Loader2 className="w-4 h-4 animate-spin" />}
                  Add Seats
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141824]/55 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-in relative w-full max-w-md rounded-3xl bg-surface border border-line-soft shadow-[0_24px_70px_rgba(20,24,36,0.22)] p-7">
            <div className="w-11 h-11 rounded-2xl bg-error-bg border border-error-line flex items-center justify-center text-error">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold tracking-tight text-ink">
              Delete {deleteTarget.eventCode}?
            </h2>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              Permanently remove{" "}
              <strong className="text-ink">{deleteTarget.name}</strong>{" "}
              permanently. Events with booking history are protected and cannot
              be deleted; customer reservations must remain available.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-10 px-4 rounded-full border border-line bg-surface hover:bg-surface-muted text-sm font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteEvent()}
                className="h-10 px-5 rounded-full bg-[#BE123C] hover:bg-[#9F1239] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                Delete Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
