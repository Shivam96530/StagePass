import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachAuthCookie,
  hashPassword,
  signAccessToken,
  toPublicUser,
} from "@/lib/auth";
import { registerSchema } from "@/lib/domain";
import { ConflictError, handleApiError, parseJsonBody } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const raw = await parseJsonBody(req);

    const normalized =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (() => {
            const obj = raw as Record<string, unknown>;
            return {
              name: obj.name ?? obj.fullName,
              email: obj.email,
              password: obj.password,
            };
          })()
        : raw;

    const input = registerSchema.parse(normalized);

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (existing) {
      throw new ConflictError(
        "An account with this email address already exists."
      );
    }

    const passwordHash = await hashPassword(input.password);

    const [created] = await db
      .insert(users)
      .values({
        name: input.name,
        email: input.email,
        passwordHash,
        role: "USER",
      })
      .returning();

    const token = await signAccessToken({
      id: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
      sessionVersion: created.sessionVersion,
    });

    const response = NextResponse.json(
      {
        message: "Account registered successfully.",
        token,
        accessToken: token,
        user: toPublicUser(created),
      },
      { status: 201 }
    );
    attachAuthCookie(response, token);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
