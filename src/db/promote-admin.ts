import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "./index";
import { users } from "./schema";

/**
 * Operator-only CLI: promote a previously registered account without a public
 * admin-registration endpoint or demo credentials. Database access is required.
 */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) {
    throw new Error("ADMIN_EMAIL is required; register the account first.");
  }

  const [updated] = await db
    .update(users)
    .set({
      role: "ADMIN",
      sessionVersion: sql`${users.sessionVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(users.email, email))
    .returning({ id: users.id, email: users.email });

  if (!updated) throw new Error("No registered account found for ADMIN_EMAIL.");
  console.log(`Administrator enabled for ${updated.email}. Sign in again to refresh the session.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
