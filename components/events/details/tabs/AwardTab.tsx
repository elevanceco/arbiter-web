import { Award, ClipboardCheck } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { EventPageData } from "@/features/events/types/event-page-data";

interface AwardTabProps {
  event: EventPageData;
}

export function AwardTab({ event }: AwardTabProps) {
  const award = event.award;

  if (!award) {
    const isAwarded = event.status === "AWARDED";

    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            {isAwarded ? (
              <Award className="h-6 w-6 text-muted-foreground" />
            ) : (
              <ClipboardCheck className="h-6 w-6 text-muted-foreground" />
            )}
          </div>

          <h3 className="font-semibold">
            {isAwarded ? "Award record unavailable" : "No award decision yet"}
          </h3>

          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {isAwarded
              ? "This event is marked as awarded, but its award record could not be found. Please contact your administrator."
              : "Once your procurement team has reviewed the quotations and recorded an award decision, the awarded supplier will appear here."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const supplier = award.eventSupplier.supplier;
  const quotation = award.quotation;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2">
            <Award className="h-5 w-5 text-muted-foreground" />
            Awarded supplier
          </CardTitle>

          <Badge variant="secondary">Awarded</Badge>
        </CardHeader>

        <CardContent className="space-y-5">
          <div>
            <p className="text-lg font-semibold">
              {supplier?.name || "Supplier not found"}
            </p>
            {/* Add supplier reference or contact details here if available. */}
            <p className="text-sm text-muted-foreground">
              Selected for this sourcing event
            </p>
          </div>

          <Separator />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">
                Quotation revision
              </p>
              <p className="font-medium">Revision {quotation.revisionNumber}</p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">Awarded on</p>
              <p className="font-medium">
                {new Date(award.awardedAt).toLocaleDateString()}
              </p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">Quotation total</p>
              <p className="font-medium">
                {new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: quotation.currency,
                }).format(Number(quotation.totalAmount))}
              </p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">Awarded by</p>
              <p className="font-medium">
                {award.awardedBy.name ?? "Procurement team"}
              </p>
            </div>
          </div>

          <Separator />

          <div>
            <p className="mb-2 text-sm font-medium">Decision rationale</p>
            <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {award.decisionRationale}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
