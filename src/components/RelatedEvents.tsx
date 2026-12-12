"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { EventCard } from "@/components/EventCard";
import { BookingModal } from "@/components/BookingModal";
import { useAuth } from "@/components/AuthProvider";
import { StaggerGrid } from "@/components/Motion";
import type { EventDTO } from "@/lib/types";

export function RelatedEvents({ events }: { events: EventDTO[] }) {
  const { user, openAuthModal } = useAuth();
  const router = useRouter();
  const [selected, setSelected] = useState<EventDTO | null>(null);

  function handleBook(event: EventDTO) {
    if (!event.canBook) return;
    if (!user) {
      openAuthModal({
        mode: "login",
        message: `Sign in to reserve seats for ${event.name}.`,
        onSuccess: () => setSelected(event),
      });
      return;
    }
    setSelected(event);
  }

  return (
    <>
      <StaggerGrid className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard key={event.id} event={event} onBookClick={handleBook} />
        ))}
      </StaggerGrid>

      <BookingModal
        key={selected?.id ?? "closed-related"}
        event={selected}
        onClose={() => setSelected(null)}
        onBooked={() => {
          setSelected(null);
          router.refresh();
        }}
      />
    </>
  );
}
