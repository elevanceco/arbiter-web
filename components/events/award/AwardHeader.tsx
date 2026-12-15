import Link from "next/link";
import { ArrowLeft, CalendarClock, FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import type { AwardWorkspaceData } from "./AwardWorkspace";

type AwardHeaderProps = {
  event: Pick<
    AwardWorkspaceData,
    "id" | "title" | "referenceCode" | "status" | "closedAt" | "roundNumber"
  >;
};

function formatDate(value: Date | string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function AwardHeader({ event }: AwardHeaderProps) {
  const isAwarded = event.status === "AWARDED";

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" className="-ml-3">
        <Link href={`/events/${event.id}`} className="flex items-center">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to RFQ
        </Link>
      </Button>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isAwarded ? "default" : "secondary"}>
                {isAwarded ? "Awarded" : "Closed"}
              </Badge>
              {event.referenceCode ? (
                <span className="text-sm text-muted-foreground">
                  {event.referenceCode}
                </span>
              ) : null}
              <span className="text-sm text-muted-foreground">
                Round {event.roundNumber}
              </span>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight">
              {event.title}
            </h1>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Quotation evaluation
              </span>
              <span className="inline-flex items-center gap-2">
                <CalendarClock className="h-4 w-4" />
                Closed {formatDate(event.closedAt)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
