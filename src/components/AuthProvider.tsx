"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { AuthResponseDTO, PublicUser } from "@/lib/types";

export type AuthModalMode = "login" | "register";
export type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: string;
  kind: ToastKind;
  message: string;
}

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  activeBookingCount: number | null;
  refreshBookingCount: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthResponseDTO>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<AuthResponseDTO>;
  logout: () => Promise<void>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  authModalMessage: string | null;
  openAuthModal: (options?: {
    mode?: AuthModalMode;
    message?: string;
    onSuccess?: (user: PublicUser) => void;
  }) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  notify: (kind: ToastKind, message: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Browser sessions use only the same-origin httpOnly cookie. The API still
 * returns a bearer token for curl/Postman, but React never persists it or sends
 * it in an Authorization header.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeBookingCount, setActiveBookingCount] = useState<number | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");
  const [authModalMessage, setAuthModalMessage] = useState<string | null>(null);
  const onSuccessRef = useRef<((user: PublicUser) => void) | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((kind: ToastKind, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchBookingCount = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings/me", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) {
        setActiveBookingCount(null);
        return;
      }
      const data = await res.json();
      const confirmed = Array.isArray(data.bookings)
        ? data.bookings.filter(
            (b: { status: string; event?: { isPast?: boolean } }) =>
              b.status === "confirmed" && !b.event?.isPast
          ).length
        : 0;
      setActiveBookingCount(confirmed);
    } catch {
      setActiveBookingCount(null);
    }
  }, []);

  const refreshBookingCount = useCallback(async () => {
    if (!user) {
      setActiveBookingCount(null);
      return;
    }
    await fetchBookingCount();
  }, [fetchBookingCount, user]);

  useEffect(() => {
    // Remove a token left by older builds; never read or re-use local storage.
    window.localStorage.removeItem("stagepass_jwt_token");
    let active = true;
    async function restoreSession() {
      try {
        const res = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          void fetchBookingCount();
        } else {
          setUser(null);
          setActiveBookingCount(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, [fetchBookingCount]);

  const handleAuthSuccess = useCallback(
    (data: AuthResponseDTO) => {
      setUser(data.user);
      void fetchBookingCount();
      setAuthModalOpen(false);
      setAuthModalMessage(null);
      const callback = onSuccessRef.current;
      onSuccessRef.current = null;
      callback?.(data.user);
    },
    [fetchBookingCount]
  );

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResponseDTO> => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed.");
      handleAuthSuccess(data);
      notify("success", `Welcome back, ${data.user.name.split(" ")[0]}.`);
      return data;
    },
    [handleAuthSuccess, notify]
  );

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResponseDTO> => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed.");
      handleAuthSuccess(data);
      notify("success", "Account created. Welcome to StagePass!");
      return data;
    },
    [handleAuthSuccess, notify]
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Clear the visible session even when the network is unavailable.
    } finally {
      setUser(null);
      setActiveBookingCount(null);
      notify("info", "You have signed out.");
    }
  }, [notify]);

  const authFetch = useCallback(
    async (input: string, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers);
      if (init?.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      return fetch(input, { ...init, headers, credentials: "same-origin" });
    },
    []
  );

  const openAuthModal = useCallback(
    (options?: {
      mode?: AuthModalMode;
      message?: string;
      onSuccess?: (user: PublicUser) => void;
    }) => {
      setAuthModalMode(options?.mode ?? "login");
      setAuthModalMessage(options?.message ?? null);
      onSuccessRef.current = options?.onSuccess ?? null;
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalMessage(null);
    onSuccessRef.current = null;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      activeBookingCount,
      refreshBookingCount,
      login,
      register,
      logout,
      authFetch,
      authModalOpen,
      authModalMode,
      authModalMessage,
      openAuthModal,
      closeAuthModal,
      setAuthModalMode,
      notify,
    }),
    [
      user,
      loading,
      activeBookingCount,
      refreshBookingCount,
      login,
      register,
      logout,
      authFetch,
      authModalOpen,
      authModalMode,
      authModalMessage,
      openAuthModal,
      closeAuthModal,
      notify,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_12px_32px_rgba(20,24,36,0.14)] backdrop-blur-md text-sm font-medium ${
              toast.kind === "success"
                ? "bg-surface/95 border-success-line text-ink"
                : toast.kind === "error"
                  ? "bg-surface/95 border-error-line text-error"
                  : "bg-surface/95 border-line text-ink"
            }`}
          >
            {toast.kind === "success" && (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
            )}
            {toast.kind === "error" && (
              <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
            )}
            {toast.kind === "info" && (
              <Info className="w-4 h-4 text-accent-text shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 transition-opacity shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}
