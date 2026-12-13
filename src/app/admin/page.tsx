"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Edit3,
  Loader2,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AdminKpiStrip } from "@/components/admin/AdminKpiStrip";
import {
  AdminEventFormModal,
  EMPTY_EVENT_FORM,
  defaultFutureDatetimeLocal,
  toDatetimeLocalValue,
  type EventFormState,
} from "@/components/admin/AdminEventFormModal";
import {
  AddSeatsModal,
  DeleteEventModal,
} from "@/components/admin/AdminSeatDeleteModals";
import {
  CATEGORY_META,
  formatCurrencyExact,
  formatEventDateShort,
  type AdminStatsDTO,
  type EventDTO,
} from "@/lib/types";

export default function AdminDashboardPage() {
  const { user, loading: authLoading, authFetch, openAuthModal, notify } =
    useAuth();

  const [events, setEvents] = useState<EventDTO[]>([]);
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [showPast, setShowPast] = useState(true);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventDTO | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_EVENT_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [seatsTarget, setSeatsTarget] = useState<EventDTO | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState("50");
  const [addingSeats, setAddingSeats] = useState(false);
  const [seatsError, setSeatsError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EventDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === "ADMIN";

  const fetchDashboardData = useCallback(async () => {
    const [eventsRes, statsRes] = await Promise.all([
      authFetch("/api/events?includePast=true", { cache: "no-store" }),
      authFetch("/api/admin/stats", { cache: "no-store" }),
    ]);
    return {
      eventsOk: eventsRes.ok,
      eventsJson: await eventsRes.json(),
      statsOk: statsRes.ok,
      statsJson: await statsRes.json(),
    };
  }, [authFetch]);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchDashboardData();
      if (!result.eventsOk) {
        setError(result.eventsJson.error || "Failed to load events.");
        return;
      }
      setEvents(Array.isArray(result.eventsJson.events) ? result.eventsJson.events : []);
      if (result.statsOk && result.statsJson.stats) {
        setStats(result.statsJson.stats);
      }
    } catch {
      setError("Network error while loading admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    fetchDashboardData()
      .then((result) => {
        if (!active) return;
        if (!result.eventsOk) {
          setError(result.eventsJson.error || "Failed to load events.");
        } else {
          setError(null);
          setEvents(
            Array.isArray(result.eventsJson.events)
              ? result.eventsJson.events
              : []
          );
        }
        if (result.statsOk && result.statsJson.stats) {
          setStats(result.statsJson.stats);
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
  }, [fetchDashboardData, isAdmin]);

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
      ...EMPTY_EVENT_FORM,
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

  async function handleSaveEvent(e: FormEvent) {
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
      const res = await authFetch(endpoint, {
        method: editingEvent ? "PUT" : "POST",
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

  async function handleAddSeats(e: FormEvent) {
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
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-line-soft" />
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-line-soft bg-surface"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-3xl border border-line-soft bg-surface p-10 shadow-[0_12px_40px_rgba(20,24,36,0.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/35 bg-warm-bg text-accent-text">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">
            Admin Sign In Required
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in with an administrator account (use the{" "}
            <strong className="text-ink">Demo Admin</strong> quick-fill button)
            to create, update, delete events, and allocate seat batches.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal({ mode: "login" })}
            className="mt-6 h-11 rounded-full bg-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Sign In as Admin
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-3xl border border-error-line bg-surface p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-error-bg text-error">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <p className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-error">
            403 Forbidden
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink">
            Admin privileges required
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Your account (<strong>{user.email}</strong>) has role{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs">
              USER
            </code>
            . Event creation, editing, deletion, and seat expansion are
            restricted to administrators.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-10 items-center rounded-full bg-action px-6 text-sm font-semibold text-white transition-colors hover:bg-action-hover"
          >
            Return to Events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-text">
            Organizer Console · Role: Admin
          </p>
          <h1 className="display mt-1 text-4xl text-ink sm:text-5xl">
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
          className="inline-flex h-11 items-center gap-2 self-start whitespace-nowrap rounded-full bg-accent px-5 text-sm font-bold text-white shadow-[0_6px_20px_rgba(232,82,46,0.28)] transition-colors hover:bg-accent-hover sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Event
        </button>
      </div>

      <AdminKpiStrip stats={stats} />

      {/* Table Toolbar */}
      <div className="mt-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by code, name, venue, or category..."
            className="h-10 w-full rounded-xl border border-line-soft bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-subtle focus:border-accent-text focus:outline-none"
          />
        </div>

        <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-semibold text-ink-muted">
          <input
            type="checkbox"
            checked={showPast}
            onChange={(e) => setShowPast(e.target.checked)}
            className="h-4 w-4 rounded border-line accent-accent"
          />
          Include past events
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-error-line bg-error-bg px-5 py-3.5 text-sm font-medium text-error"
        >
          {error}
        </div>
      )}

      {/* Events Table */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-line-soft bg-surface shadow-[0_2px_12px_rgba(20,24,36,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-soft bg-canvas text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                <th className="px-5 py-3.5">Event</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Date &amp; Venue</th>
                <th className="px-4 py-3.5 text-right">Price</th>
                <th className="px-4 py-3.5">Availability</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-muted">
                    <Loader2 className="mr-2 inline h-5 w-5 animate-spin" />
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
                      className="transition-colors hover:bg-canvas/75"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex min-w-[220px] items-center gap-3">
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
                            <p className="max-w-[240px] truncate font-bold text-ink">
                              {ev.name}
                            </p>
                            <p className="font-mono text-[11px] text-subtle">
                              {ev.eventCode}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-ink-muted">
                        <p className="font-semibold text-ink">
                          {formatEventDateShort(ev.eventDate)}
                        </p>
                        <p className="mt-0.5 max-w-[210px] truncate">
                          {ev.venue}
                          {ev.city ? ` · ${ev.city}` : ""}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums text-ink">
                        {formatCurrencyExact(ev.ticketPrice)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                        <span className="font-bold text-ink">
                          {ev.seatsAvailable.toLocaleString()}
                        </span>
                        <span className="text-xs text-subtle">
                          {" "}
                          / {ev.totalSeats.toLocaleString()}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        {ev.isPast ? (
                          <span className="inline-flex rounded-full border border-line bg-neutral-bg px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                            Past
                          </span>
                        ) : ev.isSoldOut ? (
                          <span className="inline-flex rounded-full border border-error-line bg-error-bg px-2.5 py-0.5 text-[11px] font-bold text-error">
                            Sold Out
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-success-line bg-success-bg px-2.5 py-0.5 text-[11px] font-bold text-success">
                            On Sale
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSeatsTarget(ev);
                              setSeatsToAdd("50");
                              setSeatsError(null);
                            }}
                            className="h-8 rounded-lg border border-line-soft bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-success-line hover:bg-success-bg hover:text-success"
                          >
                            + Seats
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            aria-label={`Edit ${ev.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-soft bg-surface text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ev)}
                            aria-label={`Delete ${ev.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-soft bg-surface text-ink-muted transition-colors hover:border-error-line hover:bg-error-bg hover:text-error"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      <AdminEventFormModal
        open={editorOpen}
        editingEvent={editingEvent}
        form={form}
        setForm={setForm}
        saving={saving}
        formError={formError}
        onClose={() => setEditorOpen(false)}
        onSubmit={handleSaveEvent}
      />

      <AddSeatsModal
        target={seatsTarget}
        seatsToAdd={seatsToAdd}
        setSeatsToAdd={setSeatsToAdd}
        adding={addingSeats}
        error={seatsError}
        clearError={() => setSeatsError(null)}
        onClose={() => setSeatsTarget(null)}
        onSubmit={handleAddSeats}
      />

      <DeleteEventModal
        target={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteEvent()}
      />
    </div>
  );
}
