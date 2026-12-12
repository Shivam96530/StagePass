"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

/**
 * Minimal sun/moon icon toggle shared across every route.
 * Both icons stay mounted and swap via CSS keyed to :root[data-theme="dark"]
 * so there is zero hydration mismatch or icon flicker on initial paint.
 */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      suppressHydrationWarning
      className="theme-toggle relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-muted"
    >
      <Sun className="theme-icon-sun h-[17px] w-[17px]" aria-hidden="true" />
      <Moon className="theme-icon-moon h-[17px] w-[17px]" aria-hidden="true" />
    </button>
  );
}
