"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Clock, FileText } from "lucide-react";

import type { RenegotiationEventData } from "@/features/renegotiate/server/getRenegotiationEvent";

type SupplierData = RenegotiationEventData["suppliers"][number];

type Props = {
  supplier: SupplierData;
  timezone: string;
  selected: boolean;
  onToggle: () => void;
};

export function RenegotiationSupplierCard({
  supplier,
  timezone,
  selected,
  onToggle,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  const quotation = supplier.latest;

  return (
    <div
      className={`overflow-hidden rounded-xl border transition-colors ${
        selected ? "border-primary/50 bg-primary/3" : "border-border bg-card"
      }`}
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-label={`Select ${supplier.supplierName}`}
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-primary"
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h3 className="font-semibold">{supplier.supplierName}</h3>

                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    Revision {quotation.revisionNumber}
                  </span>

                  {supplier.revisions.length > 1 && (
                    <span>{supplier.revisions.length} submissions</span>
                  )}

                  {quotation.submittedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Submitted{" "}
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                      }).format(quotation.submittedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-xs text-muted-foreground">
                  Latest quotation total
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {quotation.currency}{" "}
                  {Number(quotation.totalAmount).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 4,
                  })}
                </p>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="flex items-center justify-between border-t pt-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <span>
            {expanded ? "Hide quotation details" : "View quotation details"}
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="border-t bg-muted/30 p-4 sm:p-5">
          <div className="space-y-5">
            <div className="overflow-x-auto">
              <table className="w-full min-w-160 text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-3 pr-4 font-medium">Item</th>
                    <th className="pb-3 pr-4 font-medium">Quantity</th>
                    <th className="pb-3 pr-4 font-medium">Unit price</th>
                    <th className="pb-3 pr-4 font-medium">Quoted quantity</th>
                    <th className="pb-3 text-right font-medium">Line total</th>
                  </tr>
                </thead>

                <tbody>
                  {quotation.lines.map((line) => (
                    <tr key={line.id} className="border-b last:border-0">
                      <td className="py-3 pr-4">
                        <div className="font-medium">{line.itemName}</div>
                        {line.notes && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {line.notes}
                          </p>
                        )}
                      </td>

                      <td className="py-3 pr-4 tabular-nums">
                        {line.requestedQuantity} {line.unit}
                      </td>

                      <td className="py-3 pr-4 tabular-nums">
                        {Number(line.unitPrice).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 4,
                        })}
                      </td>

                      <td className="py-3 pr-4 tabular-nums">
                        {line.quotedQuantity} {line.unit}
                      </td>

                      <td className="py-3 text-right tabular-nums">
                        {Number(line.lineTotal).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 4,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Lead time</p>
                <p className="mt-1 text-sm font-medium">
                  {quotation.leadTimeDays != null
                    ? `${quotation.leadTimeDays} days`
                    : "Not specified"}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Quote validity</p>
                <p className="mt-1 text-sm font-medium">
                  {quotation.validUntil
                    ? new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                        timeZone: timezone,
                      }).format(quotation.validUntil)
                    : "Not specified"}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {quotation.deliveryTerms && (
                <div>
                  <p className="text-xs text-muted-foreground">
                    Delivery terms
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {quotation.deliveryTerms}
                  </p>
                </div>
              )}

              {quotation.paymentTerms && (
                <div>
                  <p className="text-xs text-muted-foreground">Payment terms</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {quotation.paymentTerms}
                  </p>
                </div>
              )}
            </div>

            {quotation.notes && (
              <div>
                <p className="text-xs text-muted-foreground">Supplier notes</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {quotation.notes}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
