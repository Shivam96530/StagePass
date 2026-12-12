import React from "react";
import Link from "next/link";
import { ArrowUpRight, LockKeyhole, RefreshCw, Zap } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

const COLUMNS = [
  {
    title: "Discover",
    links: [
      { label: "All live events", href: "/" },
      { label: "Concerts", href: "/?category=concert" },
      { label: "Conferences", href: "/?category=conference" },
      { label: "Theatre", href: "/?category=theatre" },
      { label: "Sports", href: "/?category=sports" },
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "My bookings", href: "/bookings" },
      { label: "Sign in", href: "/login" },
      { label: "Create account", href: "/register" },
      { label: "Organiser console", href: "/admin" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-surface-muted/80">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-8 w-8" />
              <span className="text-lg font-extrabold tracking-[-0.035em] text-ink">
                StagePass
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-muted">
              A ticketing platform built for live experiences — real-time seat
              availability, price-locked receipts, and free cancellation before
              the curtain rises.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {[
                { icon: LockKeyhole, label: "JWT secured" },
                { icon: Zap, label: "Live inventory" },
                { icon: RefreshCw, label: "Free cancellation" },
              ].map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-muted"
                >
                  <Icon className="h-3 w-3 text-accent-text" />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title} className="md:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">
                {column.title}
              </h3>
              <ul className="mt-3.5 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[13.5px] font-medium text-ink-muted transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">
              Need a hand?
            </h3>
            <p className="mt-3.5 text-[13.5px] leading-relaxed text-ink-muted">
              Tickets are tied to the account that booked them. Sign in with the
              same email to view, manage, or cancel a reservation.
            </p>
            <Link
              href="/bookings"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-action px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-action-hover"
            >
              Manage my tickets
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-subtle">
            © {new Date().getFullYear()} StagePass. Crafted for the live events
            community.
          </p>
          <p className="font-mono text-[11px] text-subtle">
            Next.js · PostgreSQL · Tailwind CSS
          </p>
        </div>
      </div>
    </footer>
  );
}
