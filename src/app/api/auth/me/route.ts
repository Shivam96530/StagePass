import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAuth, toPublicUser } from "@/lib/auth";
import { UnauthorizedError, handleApiError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const claims = await requireAuth(req);
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, claims.sub))
      .limit(1);

    if (!user) {
      throw new UnauthorizedError("User account no longer exists.");
    }

    return NextResponse.json({ user: toPublicUser(user) }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
