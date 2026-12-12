import type { ReactNode } from "react";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AUTH_COOKIE_NAME, verifyAccessToken } from "@/lib/auth";

/** Authorise before rendering the admin client bundle or its dashboard shell. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login");

  let claims;
  try {
    claims = await verifyAccessToken(token);
  } catch {
    redirect("/login");
  }

  const [current] = await db
    .select({ role: users.role, sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, claims.sub))
    .limit(1);
  if (!current || current.sessionVersion !== claims.sessionVersion) {
    redirect("/login");
  }
  if (current.role !== "ADMIN") redirect("/");

  return children;
}
