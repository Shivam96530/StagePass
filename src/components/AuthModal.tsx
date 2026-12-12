"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandMark } from "@/components/BrandMark";

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    authModalMessage,
    closeAuthModal,
    setAuthModalMode,
    login,
    register,
  } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function switchMode(nextMode: "login" | "register") {
    setError(null);
    setSubmitting(false);
    setAuthModalMode(nextMode);
  }

  function handleClose() {
    setError(null);
    setSubmitting(false);
    closeAuthModal();
  }

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (authModalMode === "login") {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
      setName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(kind: "user" | "admin") {
    setAuthModalMode("login");
    setError(null);
    if (kind === "admin") {
      setEmail("admin@stagepass.dev");
      setPassword("AdminPass123!");
    } else {
      setEmail("alex@example.com");
      setPassword("UserPass123!");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141824]/55 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="animate-modal-in relative w-full max-w-md rounded-3xl bg-surface border border-line-soft shadow-[0_24px_70px_rgba(20,24,36,0.22)] p-7">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close dialog"
          className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <BrandMark className="w-8 h-8" />
          <span className="text-lg font-extrabold tracking-tight text-ink">
            StagePass
          </span>
        </div>

        <h2
          id="auth-modal-title"
          className="text-2xl font-extrabold tracking-tight text-ink"
        >
          {authModalMode === "login"
            ? "Sign in to your account"
            : "Create your account"}
        </h2>
        <p className="mt-1.5 text-sm text-ink-muted">
          {authModalMessage ??
            (authModalMode === "login"
              ? "Access JWT-protected search, instant checkout, and booking management."
              : "Register in seconds to reserve tickets and manage upcoming passes.")}
        </p>

        {/* Segmented toggle */}
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`py-2 text-sm font-semibold rounded-lg transition-all ${
              authModalMode === "login"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`py-2 text-sm font-semibold rounded-lg transition-all ${
              authModalMode === "register"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {authModalMode === "register" && (
            <div>
              <label
                htmlFor="modal-name"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
              >
                Full Name
              </label>
              <input
                id="modal-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Blake"
                className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-subtle focus:bg-surface focus:border-accent-text focus:outline-none transition-colors"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="modal-email"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
            >
              Email Address
            </label>
            <input
              id="modal-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-subtle focus:bg-surface focus:border-accent-text focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="modal-password"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
            >
              Password
            </label>
            <input
              id="modal-password"
              type="password"
              required
              minLength={authModalMode === "register" ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                authModalMode === "register"
                  ? "At least 8 characters"
                  : "Enter your password"
              }
              className="w-full h-11 rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-subtle focus:bg-surface focus:border-accent-text focus:outline-none transition-colors"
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
            className="w-full h-11 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {authModalMode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        {/* Seeded accounts are a local-only assessment aid, never production UI. */}
        {process.env.NODE_ENV !== "production" && (
          <div className="mt-5 pt-5 border-t border-line-soft">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle mb-2.5">
              Quick-fill demo accounts (local only)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo("user")}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-line-soft bg-canvas hover:bg-surface-muted px-3 py-2 text-xs font-semibold text-ink transition-colors"
              >
                <UserRound className="w-3.5 h-3.5 text-ink-muted" />
                Demo Buyer
              </button>
              <button
                type="button"
                onClick={() => fillDemo("admin")}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-line-soft bg-canvas hover:bg-surface-muted px-3 py-2 text-xs font-semibold text-ink transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-accent-text" />
                Demo Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
