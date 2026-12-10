import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SourcingEventStatus } from "@/lib/generated/prisma/enums";
import { EventActionButtons } from "../EventActionButtons";
import { EventPageData } from "@/features/events/types/event-page-data";
import { EventStatusBadge } from "../EventStatusBadge";

interface EventHeaderProps {
  event: EventPageData;
}

export function EventHeader({ event }: EventHeaderProps) {
  return (
    <div className="space-y-5">
      <Link
        href="/events"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to events
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {event.title}
            </h1>

            <Badge
              variant="outline"
              className="bg-slate-50 text-slate-600 border-slate-200 font-medium"
            >
              Round {event.roundNumber}
            </Badge>

            <EventStatusBadge status={event.status} />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {event.referenceCode && (
              <span>Reference: {event.referenceCode}</span>
            )}

            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" />
              Created{" "}
              {new Intl.DateTimeFormat("en", {
                dateStyle: "medium",
                timeZone: event.timezone,
              }).format(event.createdAt)}
            </span>
          </div>
        </div>

        <EventActionButtons event={event} />
      </div>
    </div>
  );
}
