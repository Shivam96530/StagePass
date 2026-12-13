"use client";

import type { Dispatch, FormEvent, SetStateAction } from "react";
import Image from "next/image";
import { Loader2, X } from "lucide-react";
import {
  CATEGORY_META,
  EVENT_CATEGORIES,
  IMAGE_PRESETS,
  type EventCategory,
  type EventDTO,
} from "@/lib/types";

export interface EventFormState {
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

export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function defaultFutureDatetimeLocal(): string {
  const date = new Date();
  date.setDate(date.getDate() + 21);
  date.setHours(19, 30, 0, 0);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export const EMPTY_EVENT_FORM: EventFormState = {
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

interface AdminEventFormModalProps {
  open: boolean;
  editingEvent: EventDTO | null;
  form: EventFormState;
  setForm: Dispatch<SetStateAction<EventFormState>>;
  saving: boolean;
  formError: string | null;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function AdminEventFormModal({
  open,
  editingEvent,
  form,
  setForm,
  saving,
  formError,
  onClose,
  onSubmit,
}: AdminEventFormModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#141824]/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-editor-title"
    >
      <div className="animate-modal-in relative my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line-soft bg-surface p-6 shadow-[0_28px_80px_rgba(20,24,36,0.28)] sm:p-8">
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          aria-label="Close editor"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted"
        >
          <X className="h-4 w-4" />
        </button>

        <h2
          id="event-editor-title"
          className="text-2xl font-extrabold tracking-tight text-ink"
        >
          {editingEvent
            ? `Edit ${editingEvent.eventCode}`
            : "Create New Event"}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Event codes are normalized to uppercase and enforced unique at both
          the service and PostgreSQL constraint layers.
        </p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm font-semibold text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                City
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) =>
                  setForm((f) => ({ ...f, city: e.target.value }))
                }
                placeholder="New York, NY"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-semibold tabular-nums text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-semibold tabular-nums text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Featured
              </label>
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, featured: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#E8522E]"
                />
                Hero Pick
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Date &amp; Time *
            </label>
            <input
              type="datetime-local"
              required
              value={form.eventDateLocal}
              onChange={(e) =>
                setForm((f) => ({ ...f, eventDateLocal: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Describe the program, lineup, doors opening time, and seating style..."
              className="w-full resize-none rounded-xl border border-line bg-canvas p-3.5 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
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
              className="rounded-xl border border-error-line bg-error-bg px-4 py-2.5 text-sm font-medium text-error"
            >
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-11 rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingEvent ? "Save Changes" : "Publish Event"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
