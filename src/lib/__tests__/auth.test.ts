import { describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import {
  hashPassword,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  attachAuthCookie,
  AUTH_COOKIE_NAME,
} from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";

describe("Authentication Primitives (bcrypt & JWT)", () => {
  it("hashes and verifies passwords safely without matching wrong secrets", async () => {
    const hash = await hashPassword("SuperSecretPass!2026");
    expect(hash).not.toBe("SuperSecretPass!2026");
    expect(await verifyPassword("SuperSecretPass!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword!2026", hash)).toBe(false);
  });

  it("signs and verifies HS256 JWT tokens with role claim integrity", async () => {
    const token = await signAccessToken({
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "admin@stagepass.dev",
      name: "Elena Vance",
      role: "ADMIN",
    });

    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe("550e8400-e29b-41d4-a716-446655440000");
    expect(payload.email).toBe("admin@stagepass.dev");
    expect(payload.role).toBe("ADMIN");
  });

  it("rejects tampered or malformed JWT tokens with UnauthorizedError", async () => {
    await expect(verifyAccessToken("not.a.valid.jwt")).rejects.toThrow(
      UnauthorizedError
    );

    const token = await signAccessToken({
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "alex@example.com",
      name: "Alex Rivera",
      role: "USER",
    });
    const tampered = `${token.slice(0, -4)}XXXX`;
    await expect(verifyAccessToken(tampered)).rejects.toThrow(UnauthorizedError);
  });

  it("fails closed rather than signing with a fallback key when JWT_SECRET is missing", async () => {
    const previous = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      await expect(
        signAccessToken({
          id: "550e8400-e29b-41d4-a716-446655440000",
          email: "alex@example.com",
          name: "Alex Rivera",
          role: "USER",
        })
      ).rejects.toThrow(/JWT_SECRET/);
    } finally {
      if (previous === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previous;
    }
  });

  it("marks production cookies Secure by default", () => {
    vi.stubEnv("NODE_ENV", "production");
    const previous = process.env.COOKIE_SECURE;
    delete process.env.COOKIE_SECURE;
    try {
      const res = NextResponse.json({ ok: true });
      attachAuthCookie(res, "test-token");
      expect(res.cookies.get(AUTH_COOKIE_NAME)?.httpOnly).toBe(true);
      expect(res.headers.get("set-cookie")).toMatch(/; Secure(?:;|$)/i);
    } finally {
      vi.unstubAllEnvs();
      if (previous === undefined) delete process.env.COOKIE_SECURE;
      else process.env.COOKIE_SECURE = previous;
    }
  });
});
