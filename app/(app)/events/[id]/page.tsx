import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";

import type { EventDetails } from "@/components/events/details/types";
import EventPageClient from "./EventPageClient";
import { eventDetailsQuery } from "@/features/events/queries/event-details-query";
import { toEventPageData } from "@/features/events/types/event-page-data";

interface EventPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventPage({ params }: EventPageProps) {
  const { id } = await params;

  // 1. Resolve buyer authentication and organization
  const context = await resolveOrganizationContext();

  switch (context.state) {
    case "UNAUTHENTICATED":
      redirect("/sign-in");

    case "UNVERIFIED":
      redirect("/verify-email");

    case "ONBOARDING_REQUIRED":
      redirect("/onboarding");

    case "RESOLVED":
      break;
  }

  // 2. Fetch event within the buyer's organization
  const event = await prisma.sourcingEvent.findFirst({
    where: {
      id,
      organizationId: context.organization.id,
    },
    ...eventDetailsQuery,
  });

  // 3. Handle missing event
  if (!event) {
    notFound();
  }

  // 4. Convert Prisma data into serializable UI data
  const eventData = toEventPageData(event);

  return <EventPageClient event={eventData} />;
}
