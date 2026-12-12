"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { useAuth } from "@/components/AuthProvider";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_LINKS = [
  { href: "/", label: "Discover" },
  { href: "/bookings", label: "My bookings" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { user, loading, activeBookingCount, openAuthModal, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const initials = user
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="StagePass home"
          className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap"
        >
          <BrandMark className="h-8 w-8 transition-transform duration-300 group-hover:-rotate-3" />
          <span className="text-[19px] font-extrabold tracking-[-0.035em] text-ink">
            StagePass
          </span>
        </Link>

        {/* Desktop nav */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
                isActive(link.href)
                  ? "text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {link.label}
              {link.href === "/bookings" &&
                user &&
                activeBookingCount !== null &&
                activeBookingCount > 0 && (
                  <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent/12 px-1.5 text-[10.5px] font-bold tabular-nums text-accent-text">
                    {activeBookingCount}
                  </span>
                )}
              {isActive(link.href) && (
                <span className="absolute inset-x-4 -bottom-[1px] h-[2px] rounded-full bg-accent" />
              )}
            </Link>
          ))}

          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={`relative flex items-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
                isActive("/admin")
                  ? "text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-accent-text" />
              Console
              {isActive("/admin") && (
                <span className="absolute inset-x-4 -bottom-[1px] h-[2px] rounded-full bg-accent" />
              )}
            </Link>
          )}
        </nav>

        {/* Theme and account controls remain available on every screen. */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-full bg-line/80" />
          ) : user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 transition-colors hover:border-line hover:bg-surface-raised"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-action text-[11px] font-bold text-white">
                  {initials}
                </span>
                <span className="hidden max-w-[110px] truncate text-[13px] font-semibold text-ink sm:inline">
                  {user.name.split(" ")[0]}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-subtle transition-transform ${menuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {menuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close account menu"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div
                    role="menu"
                    className="animate-modal-in absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-[0_20px_50px_rgba(17,19,31,0.14)]"
                  >
                    <div className="px-3 py-2.5">
                      <p className="truncate text-sm font-bold text-ink">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-subtle">
                        {user.email}
                      </p>
                      <span className="mt-2 inline-flex items-center rounded-full border border-accent/35 bg-warm-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-text">
                        {user.role === "ADMIN" ? "Administrator" : "Member"}
                      </span>
                    </div>
                    <div className="my-1 h-px bg-line-soft" />
                    <Link
                      href="/bookings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold text-ink hover:bg-surface-muted"
                    >
                      <Ticket className="h-4 w-4 text-subtle" />
                      My bookings
                    </Link>
                    {user.role === "ADMIN" && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold text-ink hover:bg-surface-muted"
                      >
                        <LayoutDashboard className="h-4 w-4 text-subtle" />
                        Admin console
                      </Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-error hover:bg-error-bg"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: "login" })}
                className="h-9 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: "register" })}
                className="h-9 whitespace-nowrap rounded-full bg-action px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-action-hover"
              >
                Get started
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile nav */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-line bg-canvas px-4 py-2 md:hidden no-scrollbar">
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              isActive(link.href)
                ? "bg-action text-white"
                : "text-ink-muted"
            }`}
          >
            {link.label}
            {link.href === "/bookings" && activeBookingCount
              ? ` (${activeBookingCount})`
              : ""}
          </Link>
        ))}
        {user?.role === "ADMIN" && (
          <Link
            href="/admin"
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              isActive("/admin")
                ? "bg-action text-white"
                : "text-ink-muted"
            }`}
          >
            Console
          </Link>
        )}
      </div>
    </header>
  );
}
