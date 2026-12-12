import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import type { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import type { PublicUser, UserRole } from "@/lib/types";

export const AUTH_COOKIE_NAME = "stagepass_token";
const JWT_EXPIRATION = "7d";
const BCRYPT_ROUNDS = 12;

export interface JwtUserPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  /** Database-backed revocation counter. Incrementing it invalidates old tokens. */
  sessionVersion: number;
}

/** Fail closed: signing with a predictable fallback must never be possible. */
function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be set to a strong random value of at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function signAccessToken(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  sessionVersion?: number;
}): Promise<string> {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
    ver: user.sessionVersion ?? 0,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRATION)
    .sign(getJwtSecret());
}

/** Cryptographic validation only; requireAuth additionally checks the database. */
export async function verifyAccessToken(token: string): Promise<JwtUserPayload> {
  const secret = getJwtSecret();
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "USER" && payload.role !== "ADMIN") ||
      !Number.isSafeInteger(payload.ver) ||
      (payload.ver as number) < 0
    ) {
      throw new UnauthorizedError("Invalid authentication token payload.");
    }

    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      sessionVersion: payload.ver as number,
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError(
      "Your session token is invalid or has expired. Please sign in again."
    );
  }
}

export function extractTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 0) return bearer;
  }
  return req.cookies.get(AUTH_COOKIE_NAME)?.value?.trim() || null;
}

/**
 * Every protected request resolves the current account instead of trusting a
 * week-old role claim. Demotion, deletion and logout therefore take effect now.
 */
export async function requireAuth(req: NextRequest): Promise<JwtUserPayload> {
  const token = extractTokenFromRequest(req);
  if (!token) throw new UnauthorizedError("Please sign in to continue.");

  const claims = await verifyAccessToken(token);
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      sessionVersion: users.sessionVersion,
    })
    .from(users)
    .where(eq(users.id, claims.sub))
    .limit(1);

  if (!user || user.sessionVersion !== claims.sessionVersion) {
    throw new UnauthorizedError("Your session has expired. Please sign in again.");
  }

  return {
    sub: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
}

export async function requireAdmin(req: NextRequest): Promise<JwtUserPayload> {
  const user = await requireAuth(req);
  if (user.role !== "ADMIN") {
    throw new ForbiddenError("Admin privileges are required for this action.");
  }
  return user;
}

function cookieSecure(): boolean {
  // Local HTTP development works without Secure; production defaults to HTTPS.
  return process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false";
}

export function attachAuthCookie(res: NextResponse, token: string): void {
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearAuthCookie(res: NextResponse): void {
  res.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 0,
  });
}

export function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
