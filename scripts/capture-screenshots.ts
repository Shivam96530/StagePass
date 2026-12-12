import "dotenv/config";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { strict as assert } from "node:assert";
import { eq, sql } from "drizzle-orm";
import { chromium } from "playwright";
import { db, pool } from "../src/db";
import { bookings, events, users } from "../src/db/schema";

/**
 * Capture genuine screenshots and exercise the browser booking flow.
 * Prerequisites: migrations applied, dev seed run, and the app running locally.
 * Usage: npm run screenshots   (optional BASE_URL=http://localhost:3000)
 */
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const directory = path.resolve("docs/screenshots");
const email = `screenshots-${randomUUID()}@example.invalid`;
const password = "ScreenshotTest123!";

async function preparePage(page: import("playwright").Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 55));
    }
    window.scrollTo(0, 0);
    // A full-page capture includes cards outside the viewport. Ensure their
    // genuinely served poster images finish decoding before the screenshot.
    await Promise.all(
      Array.from(document.images).map(async (image) => {
        image.loading = "eager";
        await image.decode().catch(() => {});
      })
    );
  });
  await page.waitForTimeout(300);
}

async function expectTheme(page: import("playwright").Page, theme: "light" | "dark") {
  await page.waitForFunction(
    (expected) =>
      document.documentElement.dataset.theme === expected &&
      getComputedStyle(document.body).backgroundColor ===
        (expected === "dark" ? "rgb(13, 17, 27)" : "rgb(250, 249, 246)"),
    theme
  );
}

async function cleanupTestUser() {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) return;

  await db.transaction(async (tx) => {
    const owned = await tx.select().from(bookings).where(eq(bookings.userId, user.id));
    for (const booking of owned) {
      if (booking.status !== "confirmed") continue;
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, booking.eventId))
        .for("update");
      if (event) {
        await tx
          .update(events)
          .set({
            seatsAvailable: sql`${events.seatsAvailable} + ${booking.tickets}`,
          })
          .where(eq(events.id, booking.eventId));
      }
    }
    await tx.delete(bookings).where(eq(bookings.userId, user.id));
    await tx.delete(users).where(eq(users.id, user.id));
  });
  console.log("Disposable screenshot account and bookings removed.");
}

async function main() {
  await fs.mkdir(directory, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const capture = async (name: string, fullPage = true) => {
      await page.screenshot({ path: path.join(directory, name), fullPage });
      console.log(`Captured ${name}`);
    };

    // 1. Public discovery and event details.
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: /be there when/i }).waitFor();
    await preparePage(page);
    await capture("01-discover.png");

    const eventHref = await page.locator('a[href^="/events/"]').first().getAttribute("href");
    assert(eventHref, "The event list should link to a detail page.");

    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await page.waitForFunction(() =>
      document.documentElement.dataset.theme === "dark" &&
      getComputedStyle(document.body).backgroundColor === "rgb(13, 17, 27)"
    );
    await preparePage(page);
    await expectTheme(page, "dark");
    await capture("11-night-discover.png");

    const reducedConcert = page.locator('article.event-card[data-category="concert"]').first();
    await reducedConcert.hover();
    await page.locator(".event-ambient").last().waitFor({ state: "visible" });
    const reducedDuration = await reducedConcert.locator(".concert-eq span").first().evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).animationDuration)
    );
    assert(reducedDuration < 0.001, "Reduced-motion visitors should not see looping category animation.");
    await capture("12-night-concert-hover.png", false);

    await page.goto(new URL(eventHref, base).toString());
    await page.getByText("About this event").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
    await preparePage(page);
    await expectTheme(page, "dark");
    await capture("13-night-event-detail.png");

    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await page.waitForFunction(() =>
      document.documentElement.dataset.theme === "light" &&
      getComputedStyle(document.body).backgroundColor === "rgb(250, 249, 246)"
    );
    await expectTheme(page, "light");
    await capture("02-event-detail.png");

    await page.goto(base);
    await page.getByRole("button", { name: /filters/i }).first().click();
    await page.getByRole("tab", { name: "Concerts" }).click();
    await preparePage(page);
    await capture("03-search-and-filters.png");

    // 2. Registration, a real reservation, and its digital confirmation.
    await page.goto(new URL("/register", base).toString());
    await page.getByLabel("Full Name").waitFor();
    await capture("04-register.png", false);
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await expectTheme(page, "dark");
    await capture("14-night-register.png", false);
    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await page.getByLabel("Full Name").fill("Screenshot Review User");
    await page.getByLabel("Email Address").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL(new URL("/", base).toString(), { timeout: 15_000 });
    const meResponse = await page.request.get(new URL("/api/auth/me", base).toString());
    assert.equal(meResponse.status(), 200, "Registration should establish a cookie session.");
    const welcomeToast = page.getByRole("button", { name: "Dismiss notification" });
    if (await welcomeToast.count()) await welcomeToast.first().click();

    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await page.getByRole("button", { name: "Book tickets" }).first().click();
    const nightDialog = page.getByRole("dialog");
    await nightDialog.waitFor();
    await nightDialog.getByLabel("Number of tickets").fill("2");
    await expectTheme(page, "dark");
    await capture("21-night-booking-summary.png", false);
    await nightDialog.getByRole("button", { name: "Close modal" }).click();

    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await page.getByRole("button", { name: "Book tickets" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByLabel("Number of tickets").fill("2");
    await expectTheme(page, "light");
    await capture("05-booking-summary.png", false);
    await dialog.getByRole("button", { name: /confirm booking/i }).click();
    await dialog.getByText("Booking Confirmed").waitFor({ timeout: 15_000 });
    const bookingToast = page.getByRole("button", { name: "Dismiss notification" });
    if (await bookingToast.count()) await bookingToast.first().click();
    await capture("06-booking-confirmed.png", false);

    await dialog.getByRole("link", { name: /view my bookings/i }).click();
    await page.getByRole("heading", { name: "My bookings" }).waitFor();
    await page.getByRole("button", { name: /cancel booking/i }).first().waitFor();
    await preparePage(page);
    await expectTheme(page, "light");
    await capture("07-my-bookings.png");
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await expectTheme(page, "dark");
    await capture("15-night-my-bookings.png");
    await page.getByRole("button", { name: "Switch to light mode" }).click();

    await page.getByRole("button", { name: /cancel booking/i }).first().click();
    await page.getByRole("dialog", { name: /cancel this booking/i }).getByRole("button", { name: "Confirm Cancellation" }).click();
    await page.getByText("Cancelled", { exact: true }).first().waitFor();
    console.log("Browser booking and cancellation completed successfully.");

    // 3. Administrator UI, using the explicit local demo seed.
    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const admin = await adminContext.newPage();
    await admin.goto(new URL("/login", base).toString());
    await admin.getByLabel("Email Address").fill("admin@stagepass.dev");
    await admin.getByLabel("Password").fill("AdminPass123!");
    await admin.locator('form button[type="submit"]').click();
    await admin.waitForURL(new URL("/admin", base).toString(), { timeout: 15_000 });
    await admin.getByRole("heading", { name: "Event operations" }).waitFor();
    const adminToast = admin.getByRole("button", { name: "Dismiss notification" });
    if (await adminToast.count()) await adminToast.first().click();
    await preparePage(admin);
    await admin.screenshot({ path: path.join(directory, "08-admin-console.png"), fullPage: true });
    console.log("Captured 08-admin-console.png");
    await admin.getByRole("button", { name: /new event/i }).click();
    await admin.getByRole("dialog").waitFor();
    await admin.screenshot({ path: path.join(directory, "09-admin-form.png") });
    console.log("Captured 09-admin-form.png");
    await admin.goto(new URL("/admin", base).toString());
    await admin.getByRole("button", { name: "Switch to dark mode" }).click();
    await admin.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await preparePage(admin);
    await expectTheme(admin, "dark");
    await admin.screenshot({ path: path.join(directory, "16-night-admin-console.png"), fullPage: true });
    console.log("Captured 16-night-admin-console.png");
    await admin.getByRole("button", { name: /new event/i }).click();
    await admin.getByRole("dialog").waitFor();
    await expectTheme(admin, "dark");
    await admin.screenshot({ path: path.join(directory, "17-night-admin-form.png") });
    console.log("Captured 17-night-admin-form.png");
    await adminContext.close();

    // 4. Mobile preview at a real 390px viewport.
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      isMobile: true,
      hasTouch: true,
    });
    const mobile = await mobileContext.newPage();
    await mobile.goto(base);
    await preparePage(mobile);
    await expectTheme(mobile, "light");
    await mobile.screenshot({ path: path.join(directory, "10-mobile.png"), fullPage: true });
    console.log("Captured 10-mobile.png");
    await mobile.getByRole("button", { name: "Switch to dark mode" }).click();
    await mobile.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await preparePage(mobile);
    await expectTheme(mobile, "dark");
    await mobile.screenshot({ path: path.join(directory, "18-night-mobile.png"), fullPage: true });
    console.log("Captured 18-night-mobile.png");
    const horizontalOverflow = await mobile.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(horizontalOverflow, false, "Mobile layout should not scroll horizontally.");
    await mobileContext.close();

    // Verify the actual hover animations in a normal-motion browser context.
    const motionContext = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      reducedMotion: "no-preference",
    });
    const motionPage = await motionContext.newPage();
    await motionPage.goto(base);
    await motionPage.getByRole("button", { name: "Switch to dark mode" }).click();
    await expectTheme(motionPage, "dark");
    for (const [category, selector, animation, filename] of [
      ["concert", ".concert-eq span", "equalize", "12-night-concert-hover.png"],
      ["theatre", ".theatre-puppet", "marionette", "19-night-theatre-hover.png"],
      ["sports", ".sports-ball", "sports-bounce", "20-night-sports-hover.png"],
    ] as const) {
      const card = motionPage.locator(`article.event-card[data-category="${category}"]`).first();
      await card.hover();
      await card.locator("img").evaluate((image: HTMLImageElement) => image.decode().catch(() => {}));
      await motionPage.waitForTimeout(220);
      const name = await card.locator(selector).first().evaluate((element) => getComputedStyle(element).animationName);
      assert.equal(name, animation, `${category} should play its own hover animation.`);
      await motionPage.screenshot({ path: path.join(directory, filename) });
      console.log(`Captured ${filename} (${animation} verified)`);
    }
    const theatreLink = motionPage.locator('article.event-card[data-category="theatre"] a').first();
    await theatreLink.focus();
    const focusAnimation = await theatreLink.locator("xpath=..").locator(".theatre-puppet").evaluate((element) =>
      getComputedStyle(element).animationName
    );
    assert.equal(focusAnimation, "marionette", "Keyboard focus should trigger the theatre motion too.");
    await motionContext.close();

    // Even on a dark-mode OS, first-time visitors open in light mode and switch
    // to dark on a single click, persisting that choice across reload.
    const systemContext = await browser.newContext({
      colorScheme: "dark",
      reducedMotion: "reduce",
    });
    const systemPage = await systemContext.newPage();
    await systemPage.goto(base);
    await expectTheme(systemPage, "light");
    await systemPage.getByRole("button", { name: "Switch to dark mode" }).click();
    await expectTheme(systemPage, "dark");
    await systemPage.reload();
    await expectTheme(systemPage, "dark");
    await systemPage.getByRole("button", { name: "Switch to light mode" }).click();
    await expectTheme(systemPage, "light");
    await systemContext.close();

    await context.close();
    console.log("21 real screenshots; default-light single-click toggle, reload persistence, reduced motion, category motion, and booking/cancellation E2E passed.");
  } finally {
    await browser.close();
    await cleanupTestUser();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Screenshot / browser verification failed:", error);
  process.exitCode = 1;
});
