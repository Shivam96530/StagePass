"use client";

import type { FormEvent } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import type { EventDTO } from "@/lib/types";

interface AddSeatsModalProps {
  target: EventDTO | null;
  seatsToAdd: string;
  setSeatsToAdd: (value: string) => void;
  adding: boolean;
  error: string | null;
  clearError: () => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function AddSeatsModal({
  target,
  seatsToAdd,
  setSeatsToAdd,
  adding,
  error,
  clearError,
  onClose,
  onSubmit,
}: AddSeatsModalProps) {
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141824]/55 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !adding) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="animate-modal-in relative w-full max-w-md rounded-3xl border border-line-soft bg-surface p-7 shadow-[0_24px_70px_rgba(20,24,36,0.22)]">
        <button
          type="button"
          disabled={adding}
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="font-mono text-xs font-semibold text-accent-text">
          {target.eventCode}
        </p>
        <h2
          id="add-seats-title"
          className="mt-1 text-xl font-extrabold tracking-tight text-ink"
        >
          Add seats to {target.name}
        </h2>
        <p className="mt-1.5 text-sm tabular-nums text-ink-muted">
          Current availability:{" "}
          <strong className="text-ink">
            {target.seatsAvailable.toLocaleString()}
          </strong>{" "}
          of {target.totalSeats.toLocaleString()} seats.
        </p>

        <form onSubmit={onSubmit} className="mt-5">
          <div className="mb-4 grid grid-cols-4 gap-2">
            {[10, 25, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  clearError();
                  setSeatsToAdd(String(preset));
                }}
                className={`h-9 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                  seatsToAdd === String(preset)
                    ? "border-action bg-action text-white"
                    : "border-line bg-canvas text-ink hover:bg-surface-muted"
                }`}
              >
                +{preset}
              </button>
            ))}
          </div>

          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Additional Seats
          </label>
          <input
            type="number"
            required
            min={1}
            step={1}
            value={seatsToAdd}
            onChange={(e) => {
              clearError();
              setSeatsToAdd(e.target.value);
            }}
            className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-base font-bold tabular-nums text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
          />

          {Number.isInteger(Number(seatsToAdd)) && Number(seatsToAdd) >= 1 && (
            <p className="mt-2.5 text-xs font-semibold tabular-nums text-success">
              New available count:{" "}
              {(target.seatsAvailable + Number(seatsToAdd)).toLocaleString()}{" "}
              seats
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-error-line bg-error-bg px-3.5 py-2 text-sm font-medium text-error"
            >
              {error}
            </div>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              disabled={adding}
              onClick={onClose}
              className="h-10 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#15803D] px-5 text-sm font-bold text-white hover:bg-[#166534] disabled:opacity-60"
            >
              {adding && <Loader2 className="h-4 w-4 animate-spin" />}
              Add Seats
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteEventModalProps {
  target: EventDTO | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteEventModal({
  target,
  deleting,
  onClose,
  onConfirm,
}: DeleteEventModalProps) {
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141824]/55 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="animate-modal-in relative w-full max-w-md rounded-3xl border border-line-soft bg-surface p-7 shadow-[0_24px_70px_rgba(20,24,36,0.22)]">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-error-line bg-error-bg text-error">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold tracking-tight text-ink">
          Delete {target.eventCode}?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Permanently remove <strong className="text-ink">{target.name}</strong>
          . Events with booking history are protected and cannot be deleted;
          customer reservations must remain available.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="h-10 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#BE123C] px-5 text-sm font-bold text-white hover:bg-[#9F1239] disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete Event
          </button>
        </div>
      </div>
    </div>
  );
}
