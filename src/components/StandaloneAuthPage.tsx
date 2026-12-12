"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function StandaloneAuthPage({
  initialMode,
}: {
  initialMode: "login" | "register";
}) {
  const router = useRouter();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result =
        mode === "login"
          ? await login(email.trim(), password)
          : await register(name.trim(), email.trim(), password);
      router.push(result.user.role === "ADMIN" ? "/admin" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden bg-surface border border-line-soft shadow-[0_24px_60px_rgba(20,24,36,0.08)]">
        {/* Visual left panel */}
        <div className="relative hidden lg:flex flex-col justify-between p-10 bg-[#141824] text-white min-h-[540px]">
          <Image
            src="/images/event-theatre.jpg"
            alt="Evening theatre stage illuminated under warm amber light"
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10131D]/92 via-[#10131D]/35 to-[#10131D]/45" />
          <div className="relative">
            <span className="inline-flex rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              JWT-Secured Ticketing
            </span>
          </div>
          <div className="relative">
            <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
              Every seat locked atomically. Zero overselling.
            </h2>
            <p className="mt-3 text-sm text-white/80 leading-relaxed">
              Reserve passes at guaranteed checkout pricing, track active
              reservations, and cancel instantly before showtime with seats
              immediately restored.
            </p>
          </div>
        </div>

        {/* Form right panel */}
        <div className="p-8 sm:p-11 flex flex-col justify-center">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {mode === "login"
              ? "Sign in with your credentials to book tickets or access the admin console."
              : "Register for free to explore JWT-protected search and reserve seats."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label htmlFor="account-name" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                  Full Name
                </label>
                <input
                  id="account-name"
                  name="name"
                  autoComplete="name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Blake"
                  className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm focus:bg-surface focus:border-accent-text focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="account-email" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                Email Address
              </label>
              <input
                id="account-email"
                name="email"
                autoComplete="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@example.com"
                className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm focus:bg-surface focus:border-accent-text focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="account-password" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                Password
              </label>
              <input
                id="account-password"
                name="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register" ? "Minimum 8 characters" : "••••••••"
                }
                className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm focus:bg-surface focus:border-accent-text focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-error-bg border border-error-line px-3.5 py-2.5 text-sm text-error font-medium"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-accent hover:bg-accent-hover text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          {process.env.NODE_ENV !== "production" && (
            <div className="mt-5 pt-5 border-t border-line-soft">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle mb-2.5">
                Quick-fill seeded demo credentials (local only)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                    setEmail("alex@example.com");
                    setPassword("UserPass123!");
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line-soft bg-canvas hover:bg-surface-muted py-2 text-xs font-semibold text-ink"
                >
                  <UserRound className="w-3.5 h-3.5 text-ink-muted" />
                  Demo Buyer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                    setEmail("admin@stagepass.dev");
                    setPassword("AdminPass123!");
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line-soft bg-canvas hover:bg-surface-muted py-2 text-xs font-semibold text-ink"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-accent-text" />
                  Demo Admin
                </button>
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-ink-muted">
            {mode === "login" ? (
              <>
                New to StagePass?{" "}
                <Link
                  href="/register"
                  onClick={() => setMode("register")}
                  className="font-bold text-ink underline decoration-accent underline-offset-4"
                >
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link
                  href="/login"
                  onClick={() => setMode("login")}
                  className="font-bold text-ink underline decoration-accent underline-offset-4"
                >
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
