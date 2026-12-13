"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BookingModal } from "@/components/BookingModal";
import { EventCard } from "@/components/EventCard";
import { StaggerGrid, Reveal } from "@/components/Motion";
import { CategoryToolbar } from "@/components/discovery/CategoryToolbar";
import { HeroSection } from "@/components/discovery/HeroSection";
import { filterPreview } from "@/components/discovery/filterPreview";
import {
  CATEGORY_META,
  type EventCategory,
  type EventDTO,
} from "@/lib/types";

interface EventDiscoveryClientProps {
  initialEvents: EventDTO[];
  initialCategory?: EventCategory | "all";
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
  const [hoveredCategory, setHoveredCategory] = useState<EventCategory | null>(
    null
  );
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
  useEffect(() => {
    runFetchRef.current = runFetch;
  }, [runFetch]);

  useEffect(() => {
    if (user?.id) void runFetchRef.current();
  }, [user?.id]);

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
    return { count: upcoming.length, seats };
  }, [initialEvents]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    void runFetch();
  }

  function handleCategoryClick(next: EventCategory | "all") {
    setCategory(next);
    void runFetch({ category: next });
  }

  function handleIncludePastToggle() {
    if (!user) {
      openAuthModal({
        mode: "login",
        message: "Sign in to browse the event archive.",
      });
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
      <HeroSection
        user={user}
        featuredEvent={featuredEvent}
        heroStats={heroStats}
        query={query}
        setQuery={setQuery}
        category={category}
        setCategory={setCategory}
        venue={venue}
        setVenue={setVenue}
        minPrice={minPrice}
        setMinPrice={setMinPrice}
        maxPrice={maxPrice}
        setMaxPrice={setMaxPrice}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        sort={sort}
        setSort={setSort}
        showFilters={showFilters}
        setShowFilters={setShowFilters}
        activeAdvancedCount={activeAdvancedCount}
        onOpenRegister={() => openAuthModal({ mode: "register" })}
        onBookFeatured={handleBookClick}
        onSearchSubmit={handleSearchSubmit}
        onFilterFetch={(overrides) => void runFetch(overrides)}
        onClearAll={handleClearAll}
      />

      <CategoryToolbar
        category={category}
        includePast={includePast}
        hasAnyFilter={hasAnyFilter}
        eventCount={events.length}
        onCategoryClick={handleCategoryClick}
        onIncludePastToggle={handleIncludePastToggle}
        onClearAll={handleClearAll}
      />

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

      {/* Grid: the hovered poster casts a subtle category-colored glow. */}
      <section className="relative isolate mt-6">
        <AnimatePresence initial={false}>
          {hoveredCategory && (
            <motion.div
              key={hoveredCategory}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-8 -inset-y-12 z-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.42 }}
            >
              <div
                className="event-ambient h-full w-full"
                style={{
                  background: `radial-gradient(ellipse at 48% 30%, rgba(${CATEGORY_META[hoveredCategory].glowRgb}, 0.37), transparent 69%)`,
                }}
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

      {/* Trust strip */}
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
              <h3 className="mt-3 text-sm font-bold text-ink">{item.title}</h3>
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
