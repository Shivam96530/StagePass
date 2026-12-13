"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { useAuth } from "@/components/AuthProvider";
import { BrandMark } from "@/components/BrandMark";

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    authModalMessage,
    closeAuthModal,
    setAuthModalMode,
  } = useAuth();

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141824]/55 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="animate-modal-in relative w-full max-w-md rounded-3xl border border-line-soft bg-surface p-7 shadow-[0_24px_70px_rgba(20,24,36,0.22)]">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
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
            onClick={() => setAuthModalMode("login")}
            className={`rounded-lg py-2 text-sm font-semibold transition-all ${
              authModalMode === "login"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setAuthModalMode("register")}
            className={`rounded-lg py-2 text-sm font-semibold transition-all ${
              authModalMode === "register"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Create Account
          </button>
        </div>

        <AuthForm
          key={authModalMode}
          idPrefix="modal"
          mode={authModalMode}
          onModeChange={setAuthModalMode}
        />
      </div>
    </div>
  );
}
