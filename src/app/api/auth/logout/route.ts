import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { clearAuthCookie, extractTokenFromRequest, requireAuth } from "@/lib/auth";
import { UnauthorizedError, handleApiError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * Invalidate all of this account's JWTs by advancing its session version.
 * Expired or missing tokens still clear the browser cookie idempotently.
 */
export async function POST(req: NextRequest) {
  try {
    if (extractTokenFromRequest(req)) {
      try {
        const user = await requireAuth(req);
        await db
          .update(users)
          .set({
            sessionVersion: sql`${users.sessionVersion} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(users.id, user.sub));
      } catch (err) {
        if (!(err instanceof UnauthorizedError)) throw err;
      }
    }

    const response = NextResponse.json({ message: "Signed out successfully." });
    clearAuthCookie(response);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
