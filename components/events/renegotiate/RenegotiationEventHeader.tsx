import { CalendarClock, FileText } from "lucide-react";

import type { RenegotiationEventData } from "@/features/renegotiate/server/getRenegotiationEvent";

type Props = {
  event: RenegotiationEventData;
};

export function RenegotiationEventHeader({ event }: Props) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-muted-foreground/30 bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              CLOSED
            </span>
            <span className="text-xs text-muted-foreground">Renegotiation</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {event.title}
          </h1>

          {event.referenceCode && (
            <p className="text-sm text-muted-foreground">
              Reference: {event.referenceCode}
            </p>
          )}
        </div>
      </div>

      {event.description && (
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          {event.description}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="h-4 w-4" />
            Original RFQ
          </div>
          <p className="mt-2 text-sm font-medium">
            {event.referenceCode || event.id}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarClock className="h-4 w-4" />
            Closed
          </div>
          <p className="mt-2 text-sm font-medium">
            {event.closedAt
              ? new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: event.timezone,
                }).format(event.closedAt)
              : "—"}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Suppliers quoted</p>
          <p className="mt-2 text-2xl font-semibold">
            {event.suppliers.length}
          </p>
        </div>
      </div>
    </div>
  );
}
