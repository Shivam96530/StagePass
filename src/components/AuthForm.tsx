"use client";

import { useState, type FormEvent } from "react";
import { Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useAuth, type AuthModalMode } from "@/components/AuthProvider";
import type { AuthResponseDTO } from "@/lib/types";

interface AuthFormProps {
  idPrefix: string;
  mode: AuthModalMode;
  onModeChange: (nextMode: AuthModalMode) => void;
  onSuccess?: (result: AuthResponseDTO) => void;
  passwordPlaceholder?: { login: string; register: string };
  demoCaption?: string;
}

/** Shared login/registration form used by both AuthModal and StandaloneAuthPage. */
export function AuthForm({
  idPrefix,
  mode,
  onModeChange,
  onSuccess,
  passwordPlaceholder = {
    login: "Enter your password",
    register: "At least 8 characters",
  },
  demoCaption = "Quick-fill demo accounts (local only)",
}: AuthFormProps) {
  const { login, register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result =
        mode === "login"
          ? await login(email.trim(), password)
          : await register(name.trim(), email.trim(), password);
      setName("");
      setEmail("");
      setPassword("");
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(kind: "user" | "admin") {
    onModeChange("login");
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
    <>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "register" && (
          <div>
            <label
              htmlFor={`${idPrefix}-name`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted"
            >
              Full Name
            </label>
            <input
              id={`${idPrefix}-name`}
              name="name"
              autoComplete="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jordan Blake"
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-subtle transition-colors focus:border-accent-text focus:bg-surface focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor={`${idPrefix}-email`}
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted"
          >
            Email Address
          </label>
          <input
            id={`${idPrefix}-email`}
            name="email"
            autoComplete="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-subtle transition-colors focus:border-accent-text focus:bg-surface focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-password`}
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted"
          >
            Password
          </label>
          <input
            id={`${idPrefix}-password`}
            name="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            type="password"
            required
            minLength={mode === "register" ? 8 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "register"
                ? passwordPlaceholder.register
                : passwordPlaceholder.login
            }
            className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-subtle transition-colors focus:border-accent-text focus:bg-surface focus:outline-none"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-error-line bg-error-bg px-3.5 py-2.5 text-sm font-medium text-error"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </form>

      {/* Seeded accounts are a local-only assessment aid, never production UI. */}
      {process.env.NODE_ENV !== "production" && (
        <div className="mt-5 border-t border-line-soft pt-5">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">
            {demoCaption}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fillDemo("user")}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-line-soft bg-canvas px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              <UserRound className="h-3.5 w-3.5 text-ink-muted" />
              Demo Buyer
            </button>
            <button
              type="button"
              onClick={() => fillDemo("admin")}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-line-soft bg-canvas px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-accent-text" />
              Demo Admin
            </button>
          </div>
        </div>
      )}
    </>
  );
}
