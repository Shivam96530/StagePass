import type { EventCategory } from "@/lib/types";

/**
 * Tiny SVG/CSS performances, intentionally decorative and pointer-inert.
 * They animate only while their card is hovered or keyboard-focused; CSS
 * disables them entirely when the visitor requests reduced motion.
 */
export function CategoryMotion({ category }: { category: EventCategory }) {
  if (category === "concert") {
    return (
      <span className="concert-eq" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => <span key={i} />)}
      </span>
    );
  }
  if (category === "theatre") {
    return (
      <svg className="theatre-puppet h-7 w-7" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 3v8m18-8v8M3 3h26M16 3v10" opacity=".75" />
        <circle cx="16" cy="14" r="3" fill="currentColor" opacity=".6" />
        <path d="m13 19-3 6m9-6 3 6M16 18v8m0 0-4 4m4-4 4 4m-4-8-7 3m7-3 7 3" />
      </svg>
    );
  }
  if (category === "sports") {
    return (
      <svg className="sports-ball h-7 w-7" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <circle cx="16" cy="16" r="10" />
        <path d="M8.2 9.8c5.9 2.1 9.6 7.4 12.1 14.3M11.7 7.2c.6 5.1-2.8 10.3-5.3 12.1M25 11c-4.1-.1-8.8 3.3-10 8.3" />
      </svg>
    );
  }
  if (category === "conference") {
    return (
      <svg className="conference-orbit h-7 w-7" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="16" cy="16" r="3.4" fill="currentColor" opacity=".55" />
        <ellipse cx="16" cy="16" rx="12" ry="5.5" transform="rotate(-35 16 16)" />
        <ellipse cx="16" cy="16" rx="12" ry="5.5" transform="rotate(35 16 16)" />
        <circle cx="6" cy="12" r="1.8" fill="currentColor" />
      </svg>
    );
  }
  if (category === "festival") {
    return (
      <svg className="festival-spark h-7 w-7" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
        <path d="m16 2 2.6 10.9L29 16l-10.4 3.1L16 30l-2.6-10.9L3 16l10.4-3.1L16 2Z" fill="currentColor" opacity=".25" />
        <path d="m16 2 2.6 10.9L29 16l-10.4 3.1L16 30l-2.6-10.9L3 16l10.4-3.1L16 2Z" />
      </svg>
    );
  }
  return (
    <svg className="comedy-smile h-7 w-7" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="16" cy="16" r="11" />
      <path d="M11 12.5h.1m9.8 0h.1M10 19c1.6 3 4 4.5 6 4.5s4.4-1.5 6-4.5" />
    </svg>
  );
}
