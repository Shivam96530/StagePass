import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function NotFound() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center">
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-accent-text">
        404 — Page not found
      </p>
      <h1 className="display mt-4 text-5xl sm:text-6xl text-ink">
        This seat doesn&apos;t exist.
      </h1>
      <p className="mt-4 text-sm sm:text-base text-ink-muted max-w-md mx-auto leading-relaxed">
        The page or event you were looking for may have ended, sold out, or been
        moved by the organiser.
      </p>
      <div className="mt-8 flex items-center justify-center gap-3">
        <Link
          href="/"
          className="h-11 px-6 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold inline-flex items-center transition-colors"
        >
          Browse events
        </Link>
        <Link
          href="/bookings"
          className="h-11 px-6 rounded-full bg-surface border border-line hover:bg-surface-muted text-ink text-sm font-semibold inline-flex items-center transition-colors"
        >
          My bookings
        </Link>
      </div>
      <div className="mt-12 inline-flex items-center gap-2 text-xs text-subtle">
        <BrandMark className="w-5 h-5" />
        StagePass
      </div>
    </div>
  );
}
