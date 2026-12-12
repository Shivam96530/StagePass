"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { EventCard } from "@/components/EventCard";
import { BookingModal } from "@/components/BookingModal";
import { Reveal, StaggerGrid } from "@/components/Motion";
import {
  CATEGORY_META,
  EVENT_CATEGORIES,
  formatCurrency,
  formatEventDateShort,
  type EventCategory,
  type EventDTO,
} from "@/lib/types";

interface EventDiscoveryClientProps {
  initialEvents: EventDTO[];
  initialCategory?: EventCategory | "all";
}

const SORT_OPTIONS = [
  { value: "date_asc", label: "Soonest first" },
  { value: "date_desc", label: "Latest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "seats_desc", label: "Most seats available" },
] as const;

type PreviewFilters = {
  query: string;
  category: EventCategory | "all";
  venue: string;
  minPrice: string;
  maxPrice: string;
  startDate: string;
  endDate: string;
  sort: string;
};

/** Local filtering of the already-rendered upcoming preview; REST stays protected. */
function filterPreview(items: EventDTO[], f: PreviewFilters): EventDTO[] {
  const query = f.query.trim().toLowerCase();
  const venue = f.venue.trim().toLowerCase();
  const start = f.startDate ? new Date(`${f.startDate}T00:00:00Z`).getTime() : -Infinity;
  const end = f.endDate ? new Date(`${f.endDate}T23:59:59Z`).getTime() : Infinity;
  const min = f.minPrice.trim() ? Number(f.minPrice) : -Infinity;
  const max = f.maxPrice.trim() ? Number(f.maxPrice) : Infinity;

  return items
    .filter((event) => {
      const eventTime = new Date(event.eventDate).getTime();
      const text = `${event.name} ${event.venue} ${event.city} ${event.category} ${event.eventCode} ${event.description}`.toLowerCase();
      return (
        !event.isPast &&
        (f.category === "all" || event.category === f.category) &&
        (!query || text.includes(query)) &&
        (!venue || `${event.venue} ${event.city}`.toLowerCase().includes(venue)) &&
        eventTime >= start &&
        eventTime <= end &&
        event.ticketPrice >= min &&
        event.ticketPrice <= max
      );
    })
    .sort((a, b) => {
      if (f.sort === "price_asc") return a.ticketPriceCents - b.ticketPriceCents;
      if (f.sort === "price_desc") return b.ticketPriceCents - a.ticketPriceCents;
      if (f.sort === "date_desc") {
        return new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime();
      }
      if (f.sort === "seats_desc") return b.seatsAvailable - a.seatsAvailable;
      return new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
    });
}

export function EventDiscoveryClient({
  initialEvents,
  initialCategory = "all",
}: EventDiscoveryClientProps) {
  const { user, authFetch, openAuthModal } = useAuth();

  const [events, setEvents] = useState<EventDTO[]>(() =>
    initialCategory === "all"
      ? initialEvents
      : initialEvents.filter((event) => event.category === initialCategory)
  );
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<EventCategory | "all">(
    initialCategory
  );
  const [venue, setVenue] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState<string>("date_asc");
  const [includePast, setIncludePast] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState<EventDTO | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<EventCategory | null>(null);
  const reduceMotion = useReducedMotion();

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (venue.trim()) count += 1;
    if (minPrice.trim()) count += 1;
    if (maxPrice.trim()) count += 1;
    if (startDate.trim()) count += 1;
    if (endDate.trim()) count += 1;
    if (sort !== "date_asc") count += 1;
    return count;
  }, [venue, minPrice, maxPrice, startDate, endDate, sort]);

  const hasAnyFilter =
    query.trim() !== "" ||
    category !== "all" ||
    activeAdvancedCount > 0 ||
    includePast;

  const runFetch = useCallback(
    async (overrides?: {
      query?: string;
      category?: EventCategory | "all";
      venue?: string;
      minPrice?: string;
      maxPrice?: string;
      startDate?: string;
      endDate?: string;
      sort?: string;
      includePast?: boolean;
    }) => {
      const f = {
        query: overrides?.query ?? query,
        category: overrides?.category ?? category,
        venue: overrides?.venue ?? venue,
        minPrice: overrides?.minPrice ?? minPrice,
        maxPrice: overrides?.maxPrice ?? maxPrice,
        startDate: overrides?.startDate ?? startDate,
        endDate: overrides?.endDate ?? endDate,
        sort: overrides?.sort ?? sort,
        includePast: overrides?.includePast ?? includePast,
      };

      const params = new URLSearchParams();
      if (f.query.trim()) params.set("q", f.query.trim());
      if (f.category !== "all") params.set("category", f.category);
      if (f.venue.trim()) params.set("venue", f.venue.trim());
      if (f.minPrice.trim()) params.set("minPrice", f.minPrice.trim());
      if (f.maxPrice.trim()) params.set("maxPrice", f.maxPrice.trim());
      if (f.startDate.trim()) params.set("startDate", f.startDate.trim());
      if (f.endDate.trim()) params.set("endDate", f.endDate.trim());
      if (f.sort !== "date_asc") params.set("sort", f.sort);
      if (f.includePast) params.set("includePast", "true");

      const qs = params.toString();
      const usingSearch =
        Boolean(f.query.trim()) ||
        f.category !== "all" ||
        Boolean(f.venue.trim()) ||
        Boolean(f.minPrice.trim()) ||
        Boolean(f.maxPrice.trim()) ||
        Boolean(f.startDate.trim()) ||
        Boolean(f.endDate.trim()) ||
        f.sort !== "date_asc";

      if (!user) {
        setEvents(filterPreview(initialEvents, f));
        setFetchError(null);
        return;
      }

      const endpoint = usingSearch
        ? `/api/events/search${qs ? `?${qs}` : ""}`
        : `/api/events${qs ? `?${qs}` : ""}`;

      setFetching(true);
      setFetchError(null);
      try {
        const res = await authFetch(endpoint, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setFetchError(data.error || "Unable to load events right now.");
          return;
        }
        setEvents(Array.isArray(data.events) ? data.events : []);
      } catch {
        setFetchError("Network error while fetching events.");
      } finally {
        setFetching(false);
      }
    },
    [
      authFetch,
      category,
      endDate,
      includePast,
      initialEvents,
      maxPrice,
      minPrice,
      query,
      sort,
      startDate,
      user,
      venue,
    ]
  );

  const runFetchRef = useRef(runFetch);

  // Keep the debounced search pointed at the latest filter-aware fetcher.
  useEffect(() => {
    runFetchRef.current = runFetch;
  }, [runFetch]);

  // After sign-in, refresh any selected filters through the protected API.
  useEffect(() => {
    if (user?.id) void runFetchRef.current();
  }, [user?.id]);

  // Debounced keyword search — runs outside the effect body to stay render-safe.
  const isFirstQueryRun = useRef(true);
  useEffect(() => {
    if (isFirstQueryRun.current) {
      isFirstQueryRun.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void runFetchRef.current({ query });
    }, 420);
    return () => window.clearTimeout(timer);
  }, [query]);

  const featuredEvent = useMemo(
    () =>
      initialEvents.find((e) => e.featured && e.canBook) ??
      events.find((e) => e.canBook) ??
      initialEvents[0] ??
      null,
    [events, initialEvents]
  );

  const heroStats = useMemo(() => {
    const upcoming = initialEvents.filter((e) => !e.isPast);
    const seats = upcoming.reduce((sum, e) => sum + e.seatsAvailable, 0);
    const categories = new Set(upcoming.map((e) => e.category)).size;
    return { count: upcoming.length, seats, categories };
  }, [initialEvents]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runFetch();
  }

  function handleCategoryClick(next: EventCategory | "all") {
    setCategory(next);
    void runFetch({ category: next });
  }

  function handleIncludePastToggle() {
    if (!user) {
      openAuthModal({ mode: "login", message: "Sign in to browse the event archive." });
      return;
    }
    const next = !includePast;
    setIncludePast(next);
    void runFetch({ includePast: next });
  }

  function handleClearAll() {
    setQuery("");
    setCategory("all");
    setVenue("");
    setMinPrice("");
    setMaxPrice("");
    setStartDate("");
    setEndDate("");
    setSort("date_asc");
    setIncludePast(false);
    void runFetch({
      query: "",
      category: "all",
      venue: "",
      minPrice: "",
      maxPrice: "",
      startDate: "",
      endDate: "",
      sort: "date_asc",
      includePast: false,
    });
  }

  function handleBookClick(event: EventDTO) {
    if (!event.canBook) return;
    if (!user) {
      openAuthModal({
        mode: "login",
        message: `Sign in to reserve seats for ${event.name}.`,
        onSuccess: () => setSelectedEvent(event),
      });
      return;
    }
    setSelectedEvent(event);
  }

  function handleBooked(updatedEvent: EventDTO) {
    setEvents((prev) =>
      prev.map((item) => (item.id === updatedEvent.id ? updatedEvent : item))
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8">
      {/* ── Hero ─────────────────────────────────────────────── */}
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
                {!user && (
                  <button
                    type="button"
                    onClick={() => openAuthModal({ mode: "register" })}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/18"
                  >
                    Create free account
                  </button>
                )}
                {user && (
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
                        onClick={() => handleBookClick(featuredEvent)}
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
            onSubmit={handleSearchSubmit}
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
                      void runFetch({ query: "" });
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
                  void runFetch({ category: val });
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
                          void runFetch({ sort: e.target.value });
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
                        onClick={handleClearAll}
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

      {/* ── Filter toolbar ────────────────────────────────────── */}
      <section
        id="events"
        className="scroll-mt-24 pt-8"
        aria-label="Event filters"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
            role="tablist"
            aria-label="Categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === "all"}
              onClick={() => handleCategoryClick("all")}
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
                onClick={() => handleCategoryClick(cat)}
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
              onClick={handleIncludePastToggle}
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
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold text-accent-text hover:text-accent-text"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}

            <span className="whitespace-nowrap text-[11.5px] font-semibold tabular-nums text-subtle">
              {events.length} {events.length === 1 ? "event" : "events"}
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

      {!user && (
        <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-line bg-surface-muted/70 px-5 py-3 text-xs text-ink-muted sm:flex-row sm:items-center">
          <span>
            You&apos;re browsing as a guest.{" "}
            <strong className="font-semibold text-ink">Sign in</strong> to
            reserve seats and manage your passes.
          </span>
          <button
            type="button"
            onClick={() => openAuthModal({ mode: "login" })}
            className="self-start whitespace-nowrap text-[11.5px] font-bold text-ink underline decoration-accent underline-offset-4 hover:text-accent-text sm:self-auto"
          >
            Sign in →
          </button>
        </div>
      )}

      {fetchError && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-error-line bg-error-bg px-5 py-3.5 text-sm font-medium text-error"
        >
          {fetchError}
        </div>
      )}

      {/* ── Grid: the hovered poster casts a subtle category-colored glow. ── */}
      <section className="relative isolate mt-6">
        <AnimatePresence initial={false}>
          {hoveredCategory && (
            <motion.div
              key={hoveredCategory}
              aria-hidden="true"
              className="absolute -inset-x-8 -inset-y-12 z-0 pointer-events-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.42 }}
            >
              <div
                className="event-ambient h-full w-full"
                style={{ background: `radial-gradient(ellipse at 48% 30%, rgba(${CATEGORY_META[hoveredCategory].glowRgb}, 0.37), transparent 69%)` }}
              />
            </motion.div>
          )}
        </AnimatePresence>
        <div className="relative z-10">
        {fetching ? (
          <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-[20px] border border-line bg-surface"
              >
                <div className="aspect-[16/10] animate-pulse bg-surface-muted" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-24 animate-pulse rounded-full bg-surface-muted" />
                  <div className="h-5 w-3/4 animate-pulse rounded-lg bg-surface-muted" />
                  <div className="h-4 w-1/2 animate-pulse rounded-lg bg-surface-muted" />
                  <div className="mt-4 h-10 w-full animate-pulse rounded-xl bg-surface-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-3xl border border-line bg-surface px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-ink-muted">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="display mt-4 text-2xl text-ink">
              No events match that search
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
              Try widening your date range, raising your maximum price, or
              exploring a different category.
            </p>
            <button
              type="button"
              onClick={handleClearAll}
              className="mt-6 h-10 rounded-full bg-action px-5 text-sm font-semibold text-white transition-colors hover:bg-action-hover"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <StaggerGrid className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBookClick={handleBookClick}
                onHoverCategory={setHoveredCategory}
              />
            ))}
          </StaggerGrid>
        )}
        </div>
      </section>

      {/* ── Trust strip ───────────────────────────────────────── */}
      <Reveal className="mt-16">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
          {[
            {
              title: "Locked pricing",
              body: "Your total is captured the second you book — later price changes never alter your receipt.",
            },
            {
              title: "No overselling",
              body: "Every reservation is serialised against live inventory, so the seat you see is the seat you get.",
            },
            {
              title: "Cancel with ease",
              body: "Changed plans? Cancel free of charge before the event starts and seats return instantly.",
            },
          ].map((item) => (
            <div key={item.title} className="bg-surface px-6 py-7">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <h3 className="mt-3 text-sm font-bold text-ink">
                {item.title}
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </Reveal>

      <BookingModal
        key={selectedEvent?.id ?? "closed"}
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </div>
  );
}
