import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachAuthCookie,
  signAccessToken,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";

// A public, non-account bcrypt hash keeps unknown-email and wrong-password
// requests on the same cost path. It is not a credential or signing secret.
const DUMMY_PASSWORD_HASH =
  "$2b$12$LniZzniXoBd0pmxWpJny5etuGeodwN55/57xH9BfiHhafvgCK4Z9K";
import { loginSchema } from "@/lib/domain";
import {
  UnauthorizedError,
  ValidationError,
  handleApiError,
} from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json().catch(() => {
      throw new ValidationError("Request body must be valid JSON.");
    });

    const input = loginSchema.parse(raw);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    // Compare with a real bcrypt hash even when the email does not exist.
    // The response stays generic and the timing no longer reveals account existence.
    const valid = await verifyPassword(
      input.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH
    );
    if (!user || !valid) {
      throw new UnauthorizedError("Invalid email address or password.");
    }

    const token = await signAccessToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });

    const response = NextResponse.json(
      {
        message: "Signed in successfully.",
        token,
        accessToken: token,
        user: toPublicUser(user),
      },
      { status: 200 }
    );
    attachAuthCookie(response, token);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
