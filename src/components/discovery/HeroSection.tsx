"use client";

import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { SORT_OPTIONS } from "@/components/discovery/filterPreview";
import {
  CATEGORY_META,
  EVENT_CATEGORIES,
  formatCurrency,
  formatEventDateShort,
  type EventCategory,
  type EventDTO,
  type PublicUser,
} from "@/lib/types";

interface HeroSectionProps {
  user: PublicUser | null;
  featuredEvent: EventDTO | null;
  heroStats: { count: number; seats: number };
  query: string;
  setQuery: (v: string) => void;
  category: EventCategory | "all";
  setCategory: (v: EventCategory | "all") => void;
  venue: string;
  setVenue: (v: string) => void;
  minPrice: string;
  setMinPrice: (v: string) => void;
  maxPrice: string;
  setMaxPrice: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  sort: string;
  setSort: (v: string) => void;
  showFilters: boolean;
  setShowFilters: (fn: (v: boolean) => boolean) => void;
  activeAdvancedCount: number;
  onOpenRegister: () => void;
  onBookFeatured: (event: EventDTO) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onFilterFetch: (overrides?: {
    query?: string;
    category?: EventCategory | "all";
    sort?: string;
  }) => void;
  onClearAll: () => void;
}

export function HeroSection({
  user,
  featuredEvent,
  heroStats,
  query,
  setQuery,
  category,
  setCategory,
  venue,
  setVenue,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  sort,
  setSort,
  showFilters,
  setShowFilters,
  activeAdvancedCount,
  onOpenRegister,
  onBookFeatured,
  onSearchSubmit,
  onFilterFetch,
  onClearAll,
}: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-action shadow-[0_30px_70px_-30px_rgba(17,19,31,0.55)]">
      <div className="absolute inset-0">
        <Image
          src="/images/hero-concert.jpg"
          alt="Arena concert lit by warm coral and indigo stage beams"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E18]/95 via-[#0B0E18]/60 to-[#0B0E18]/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E18]/85 via-[#0B0E18]/40 to-transparent" />
        <div className="hairline-grid absolute inset-0 opacity-40" />
      </div>

      <div className="relative flex min-h-[430px] flex-col justify-between px-6 pb-7 pt-11 sm:px-10 sm:pb-9 sm:pt-14 lg:px-14">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/95 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-[#FF9C7E]" />
              The 2026 season is live
            </span>

            <h1 className="display mt-5 text-[46px] leading-[0.98] text-white sm:text-[62px] lg:text-[68px]">
              Be there when
              <br />
              it <em className="text-[#FFB59E]">happens.</em>
            </h1>

            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/75">
              Concerts, keynotes, theatre and finals — hand-picked live
              experiences with live seat counts and free cancellation before
              showtime.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="#events"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(232,82,46,0.8)] transition-colors hover:bg-accent-hover"
              >
                Browse events
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user ? (
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/18"
                >
                  Create free account
                </button>
              ) : (
                <Link
                  href="/bookings"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/18"
                >
                  <Ticket className="h-4 w-4" />
                  My bookings
                </Link>
              )}
            </div>
          </motion.div>

          {/* Spotlight card */}
          {featuredEvent && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.7,
                delay: 0.15,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="hidden w-[300px] shrink-0 lg:block"
            >
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xl">
                <div className="relative h-32 w-full">
                  <Image
                    src={featuredEvent.imageUrl}
                    alt={featuredEvent.name}
                    fill
                    sizes="300px"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E18]/85 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full border border-white/25 bg-black/35 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-md">
                    Spotlight
                  </span>
                  <p className="absolute bottom-2.5 left-3 right-3 line-clamp-1 text-[13px] font-bold text-white">
                    {featuredEvent.name}
                  </p>
                </div>
                <div className="space-y-2 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                    <CalendarDays className="h-3 w-3 shrink-0" />
                    <span className="truncate">
                      {formatEventDateShort(featuredEvent.eventDate)}
                    </span>
                  </p>
                  <p className="text-[11px] text-white/70">
                    {featuredEvent.venue}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[15px] font-bold tabular-nums text-white">
                      {formatCurrency(featuredEvent.ticketPrice)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onBookFeatured(featuredEvent)}
                      className="on-image-white rounded-full bg-surface px-3 py-1.5 text-[11px] font-bold text-ink transition-colors"
                    >
                      Reserve
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Search */}
        <form
          onSubmit={onSearchSubmit}
          className="mt-9 rounded-2xl border border-line bg-surface p-2 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)]"
        >
          <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-subtle" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events, artists, venues or cities"
                aria-label="Search events"
                className="h-11 w-full rounded-xl pl-10 pr-8 text-sm text-ink placeholder:text-subtle transition-colors focus:bg-canvas focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    onFilterFetch({ query: "" });
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 text-subtle transition-colors hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="hidden h-7 w-px bg-line md:block" />

            <select
              value={category}
              onChange={(e) => {
                const val = e.target.value as EventCategory | "all";
                setCategory(val);
                onFilterFetch({ category: val });
              }}
              aria-label="Filter by category"
              className="h-11 rounded-xl bg-canvas px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted focus:outline-none md:w-44 md:bg-transparent"
            >
              <option value="all">All categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].plural}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-semibold transition-colors ${
                showFilters || activeAdvancedCount > 0
                  ? "border-ink bg-action/[0.04] text-ink"
                  : "border-line bg-surface text-ink-muted hover:bg-canvas"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeAdvancedCount > 0 && (
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10.5px] font-bold tabular-nums text-white">
                  {activeAdvancedCount}
                </span>
              )}
            </button>

            <button
              type="submit"
              className="h-11 whitespace-nowrap rounded-xl bg-action px-6 text-sm font-bold text-white transition-colors hover:bg-action-hover"
            >
              Search
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-2 grid grid-cols-1 gap-3 border-t border-line px-2 pb-2 pt-4 sm:grid-cols-2 lg:grid-cols-6">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-subtle">
                      Venue / city
                    </label>
                    <input
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      placeholder="e.g. Beacon"
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-subtle focus:border-accent-text focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-subtle">
                      From date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-subtle">
                      To date
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-subtle">
                      Min price ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="0"
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink placeholder:text-subtle focus:border-accent-text focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-subtle">
                      Max price ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="500"
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink placeholder:text-subtle focus:border-accent-text focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-subtle">
                      Sort by
                    </label>
                    <select
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value);
                        onFilterFetch({ sort: e.target.value });
                      }}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink focus:border-accent-text focus:bg-surface focus:outline-none"
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line px-2 pb-2 pt-3">
                  <p className="text-[11px] text-subtle">
                    Combine any filters, then press Search.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClearAll}
                      className="text-[11.5px] font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      Reset all
                    </button>
                    <button
                      type="submit"
                      className="h-8 rounded-full bg-accent px-3.5 text-[11.5px] font-bold text-white transition-colors hover:bg-accent-hover"
                    >
                      Apply filters
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        {/* Hero stats */}
        <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-2 text-white/70">
          <span className="inline-flex items-center gap-2 text-[11.5px] font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5BE59A]" />
            <strong className="font-bold tabular-nums text-white">
              {heroStats.count}
            </strong>{" "}
            upcoming events
          </span>
          <span className="text-[11.5px] font-medium">
            <strong className="font-bold tabular-nums text-white">
              {heroStats.seats.toLocaleString()}
            </strong>{" "}
            seats available
          </span>
          <span className="hidden items-center gap-2 text-[11.5px] font-medium sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FFB59E]" />
            Free cancellation before showtime
          </span>
        </div>
      </div>
    </section>
  );
}
