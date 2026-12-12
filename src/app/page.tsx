import React from "react";
import { listEvents } from "@/lib/services/events-service";
import { EventDiscoveryClient } from "@/components/EventDiscoveryClient";
import { EVENT_CATEGORIES, type EventCategory, type EventDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;

  let initialEvents: EventDTO[] = [];
  try {
    initialEvents = await listEvents({ includePast: false });
  } catch (err) {
    console.error("[HOME_PAGE_DB_ERROR]", err);
  }

  const rawCategory = params.category?.toLowerCase();
  const initialCategory: EventCategory | "all" =
    rawCategory && (EVENT_CATEGORIES as readonly string[]).includes(rawCategory)
      ? (rawCategory as EventCategory)
      : "all";

  return (
    <EventDiscoveryClient
      initialEvents={initialEvents}
      initialCategory={initialCategory}
    />
  );
}
