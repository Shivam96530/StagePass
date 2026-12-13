"use client";

import { CalendarDays, CheckCircle2, RotateCcw } from "lucide-react";
import {
  CATEGORY_META,
  EVENT_CATEGORIES,
  type EventCategory,
} from "@/lib/types";

interface CategoryToolbarProps {
  category: EventCategory | "all";
  includePast: boolean;
  hasAnyFilter: boolean;
  eventCount: number;
  onCategoryClick: (next: EventCategory | "all") => void;
  onIncludePastToggle: () => void;
  onClearAll: () => void;
}

export function CategoryToolbar({
  category,
  includePast,
  hasAnyFilter,
  eventCount,
  onCategoryClick,
  onIncludePastToggle,
  onClearAll,
}: CategoryToolbarProps) {
  return (
    <section
      id="events"
      className="scroll-mt-24 pt-8"
      aria-label="Event filters"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === "all"}
            onClick={() => onCategoryClick("all")}
            className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-all ${
              category === "all"
                ? "bg-action text-white shadow-sm"
                : "border border-line bg-surface text-ink-muted hover:border-line hover:text-ink"
            }`}
          >
            All events
          </button>
          {EVENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => onCategoryClick(cat)}
              className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-all ${
                category === cat
                  ? "bg-action text-white shadow-sm"
                  : "border border-line bg-surface text-ink-muted hover:border-line hover:text-ink"
              }`}
            >
              {CATEGORY_META[cat].plural}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 lg:justify-end">
          <button
            type="button"
            onClick={onIncludePastToggle}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[11.5px] font-semibold transition-colors ${
              includePast
                ? "border-ink bg-action/[0.06] text-ink"
                : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            {includePast ? "Showing past" : "Include past"}
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold text-accent-text hover:text-accent-text"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}

          <span className="whitespace-nowrap text-[11.5px] font-semibold tabular-nums text-subtle">
            {eventCount} {eventCount === 1 ? "event" : "events"}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h2 className="display text-[30px] leading-tight text-ink sm:text-[34px]">
            {category === "all"
              ? includePast
                ? "The full calendar"
                : "Happening soon"
              : CATEGORY_META[category].plural}
          </h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            {includePast
              ? "Including events that have already taken place."
              : "Live availability shown — reserve before it sells out."}
          </p>
        </div>
        <span className="hidden items-center gap-1.5 text-[11px] font-medium text-subtle sm:flex">
          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
          Seats update in real time
        </span>
      </div>
    </section>
  );
}
