"use client";

import { CalendarDays, Clock3, FileText, History } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import type {
  AwardQuotation,
  AwardSupplier,
} from "./AwardWorkspace";

type QuotationDetailProps = {
  supplier: AwardSupplier | undefined;
  quotation: AwardQuotation | undefined;
  onSelectRevision: (quotationId: string) => void;
};

function formatDate(value: Date | string | null) {
  if (!value) return "Not specified";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatMoney(value: string, currency: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function QuotationDetail({
  supplier,
  quotation,
  onSelectRevision,
}: QuotationDetailProps) {
  if (!supplier || !quotation) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quotation details</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Select a supplier with a submitted quotation to inspect its details.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg">Quotation details</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {supplier.supplier.legalName}
            </p>
          </div>
          <Badge variant="outline">
            Revision {quotation.revisionNumber}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Quotation total</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {formatMoney(quotation.totalAmount, quotation.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Submitted</p>
            <p className="mt-1 text-sm font-medium">
              {formatDate(quotation.submittedAt)}
            </p>
          </div>
        </div>

        <Separator />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex gap-2">
            <Clock3 className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Lead time</p>
              <p className="text-sm font-medium">
                {quotation.leadTimeDays != null
                  ? `${quotation.leadTimeDays} days`
                  : "Not specified"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Valid until</p>
              <p className="text-sm font-medium">
                {quotation.validUntil
                  ? formatDate(quotation.validUntil)
                  : "Not specified"}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <p className="text-sm font-medium">Delivery terms</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
              {quotation.deliveryTerms || "Not provided"}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">Payment terms</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
              {quotation.paymentTerms || "Not provided"}
            </p>
          </div>
          {quotation.notes ? (
            <div>
              <p className="text-sm font-medium">Supplier notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                {quotation.notes}
              </p>
            </div>
          ) : null}
        </div>

        <Separator />

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm font-medium">Revision history</p>
          </div>

          <div className="space-y-2">
            {supplier.quotations.map((revision) => {
              const selected = revision.id === quotation.id;

              return (
                <button
                  key={revision.id}
                  type="button"
                  onClick={() => onSelectRevision(revision.id)}
                  className={`flex w-full items-center justify-between rounded-md border p-3 text-left transition-colors hover:bg-muted/50 ${
                    selected ? "border-primary bg-muted/40" : ""
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">
                        Revision {revision.revisionNumber}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(revision.submittedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium tabular-nums">
                      {formatMoney(revision.totalAmount, revision.currency)}
                    </p>
                    {selected ? (
                      <Badge variant="secondary" className="mt-1">
                        Selected
                      </Badge>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
