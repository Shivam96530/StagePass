"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";

export function StandaloneAuthPage({
  initialMode,
}: {
  initialMode: "login" | "register";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(initialMode);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-line-soft bg-surface shadow-[0_24px_60px_rgba(20,24,36,0.08)] lg:grid-cols-2">
        {/* Visual left panel */}
        <div className="relative hidden min-h-[540px] flex-col justify-between bg-[#141824] p-10 text-white lg:flex">
          <Image
            src="/images/event-theatre.jpg"
            alt="Evening theatre stage illuminated under warm amber light"
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10131D]/92 via-[#10131D]/35 to-[#10131D]/45" />
          <div className="relative">
            <span className="inline-flex rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider backdrop-blur-md">
              JWT-Secured Ticketing
            </span>
          </div>
          <div className="relative">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              Every seat locked atomically. Zero overselling.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              Reserve passes at guaranteed checkout pricing, track active
              reservations, and cancel instantly before showtime with seats
              immediately restored.
            </p>
          </div>
        </div>

        {/* Form right panel */}
        <div className="flex flex-col justify-center p-8 sm:p-11">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {mode === "login"
              ? "Sign in with your credentials to book tickets or access the admin console."
              : "Register for free to explore JWT-protected search and reserve seats."}
          </p>

          <AuthForm
            idPrefix="account"
            mode={mode}
            onModeChange={setMode}
            passwordPlaceholder={{
              login: "••••••••",
              register: "Minimum 8 characters",
            }}
            demoCaption="Quick-fill seeded demo credentials (local only)"
            onSuccess={(result) =>
              router.push(result.user.role === "ADMIN" ? "/admin" : "/")
            }
          />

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
