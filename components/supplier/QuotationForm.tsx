"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { submitQuotationAction } from "@/features/supplier/actions/quotationActions";

type RenegotiationItem = {
  requestedQuantity: string;
  targetUnitPrice: string;
  originalQuotedQuantity: string;
  originalUnitPrice: string;
  currency: string;
  unit: string;
};

type Lot = {
  id: string;
  name: string;
  items: {
    id: string;
    name: string;
    unit: string;
    quantity: string;
    specification: string | null;
    renegotiation: RenegotiationItem | null;
  }[];
};

type LineState = {
  quotedQuantity: string;
  unitPrice: string;
  leadTimeDays: string;
  notes: string;
};

type Defaults = {
  leadTimeDays: number | null;
  validUntil: string;
  deliveryTerms: string;
  paymentTerms: string;
  notes: string;
  lines: Record<
    string,
    {
      quotedQuantity: string;
      unitPrice: string;
      leadTimeDays: number | null;
      notes: string;
    }
  >;
} | null;

export function QuotationForm({
  eventId,
  currency,
  lots,
  defaults,
  nextRevision,
}: {
  eventId: string;
  currency: string;
  lots: Lot[];
  defaults: Defaults | undefined;
  nextRevision: number;
}) {
  const router = useRouter();

  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [lines, setLines] = useState<Record<string, LineState>>(() =>
    Object.fromEntries(
      lots.flatMap((lot) =>
        lot.items.map((item) => {
          const d = defaults?.lines[item.id];

          return [
            item.id,
            {
              quotedQuantity: d?.quotedQuantity ?? item.quantity,
              unitPrice: d?.unitPrice ?? "",
              leadTimeDays: d?.leadTimeDays?.toString() ?? "",
              notes: d?.notes ?? "",
            },
          ];
        }),
      ),
    ),
  );

  const [leadTimeDays, setLeadTimeDays] = useState(
    defaults?.leadTimeDays?.toString() ?? "",
  );

  const [validUntil, setValidUntil] = useState(defaults?.validUntil ?? "");

  const [deliveryTerms, setDeliveryTerms] = useState(
    defaults?.deliveryTerms ?? "",
  );

  const [paymentTerms, setPaymentTerms] = useState(
    defaults?.paymentTerms ?? "",
  );

  const [notes, setNotes] = useState(defaults?.notes ?? "");

  // Display-only estimate. The server recomputes the authoritative total.
  const estimate = useMemo(() => {
    let total = 0;

    for (const line of Object.values(lines)) {
      const quantity = Number(line.quotedQuantity);
      const price = Number(line.unitPrice);

      if (
        Number.isFinite(quantity) &&
        Number.isFinite(price) &&
        quantity > 0 &&
        price > 0
      ) {
        total += quantity * price;
      }
    }

    return total;
  }, [lines]);

  function setLine(id: string, patch: Partial<LineState>) {
    setLines((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        ...patch,
      },
    }));
  }

  function toInt(value: string) {
    return value.trim() === "" ? null : Number(value);
  }

  function onSubmit() {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const result = await submitQuotationAction(eventId, {
          currency,
          leadTimeDays: toInt(leadTimeDays),
          validUntil: validUntil || null,
          deliveryTerms: deliveryTerms || null,
          paymentTerms: paymentTerms || null,
          notes: notes || null,
          lines: Object.entries(lines).map(([itemId, line]) => ({
            itemId,
            quotedQuantity: line.quotedQuantity,
            unitPrice: line.unitPrice,
            leadTimeDays: toInt(line.leadTimeDays),
            notes: line.notes || null,
          })),
        });

        if (result.ok) {
          setSuccess(`Revision ${result.revisionNumber} submitted.`);
          router.refresh();
        } else {
          setError(result.message);
        }
      } catch {
        setError(
          "Something went wrong while submitting your quotation. Please try again.",
        );
      }
    });
  }

  const hasRenegotiation = lots.some((lot) =>
    lot.items.some((item) => item.renegotiation !== null),
  );

  return (
    <div className="space-y-6">
      {hasRenegotiation && (
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

          <div>
            <p className="font-medium">Review your revised quotation</p>

            <p className="mt-1 text-sm text-muted-foreground">
              The buyer's requested terms and your previous offer are shown for
              reference. Enter your revised offer in the editable fields below.
            </p>
          </div>
        </div>
      )}

      {lots.map((lot, lotIndex) => (
        <section
          key={lot.id}
          className="overflow-hidden rounded-xl border bg-background shadow-sm"
        >
          <div className="border-b px-5 py-4">
            <p className="text-xs font-medium text-muted-foreground">
              LOT {lotIndex + 1}
            </p>

            <h4 className="mt-1 font-semibold">{lot.name}</h4>
          </div>

          <div className="divide-y">
            {lot.items.map((item) => {
              const line = lines[item.id];

              if (!line) return null;

              const requested = item.renegotiation;

              return (
                <div key={item.id} className="space-y-5 px-5 py-5">
                  {/* Item information */}
                  <div>
                    <p className="font-medium">{item.name}</p>

                    <p className="text-xs text-muted-foreground">
                      Original RFQ requirement: {item.quantity} {item.unit}
                    </p>

                    {item.specification && (
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">
                        {item.specification}
                      </p>
                    )}
                  </div>

                  {/* Renegotiation comparison */}
                  {requested && (
                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <RefreshCw className="h-4 w-4 text-primary" />

                        <p className="text-sm font-semibold">
                          Buyer's requested terms
                        </p>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-md bg-background p-3">
                          <p className="text-xs text-muted-foreground">
                            Requested quantity
                          </p>

                          <p className="mt-1 font-semibold">
                            {requested.requestedQuantity} {requested.unit}
                          </p>
                        </div>

                        <div className="rounded-md bg-background p-3">
                          <p className="text-xs text-muted-foreground">
                            Target unit price
                          </p>

                          <p className="mt-1 font-semibold">
                            {requested.currency} {requested.targetUnitPrice}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 border-t border-primary/10 pt-3">
                        <p className="mb-2 text-xs font-medium text-muted-foreground">
                          Your previous offer
                        </p>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Previous quantity
                            </p>

                            <p className="text-sm font-medium">
                              {requested.originalQuotedQuantity}{" "}
                              {requested.unit}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-muted-foreground">
                              Previous unit price
                            </p>

                            <p className="text-sm font-medium">
                              {requested.currency} {requested.originalUnitPrice}
                            </p>
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-muted-foreground">
                        These are the buyer's requested terms. You can enter
                        your proposed quantities and prices below.
                      </p>
                    </div>
                  )}

                  {/* Supplier's editable quotation */}
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {requested ? "Your revised offer" : "Your offer"}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        Enter the quantity and pricing you are proposing to the
                        buyer.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor={`qty-${item.id}`}>
                          Quantity ({item.unit})
                        </Label>

                        <Input
                          id={`qty-${item.id}`}
                          inputMode="decimal"
                          value={line.quotedQuantity}
                          onChange={(e) =>
                            setLine(item.id, {
                              quotedQuantity: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`price-${item.id}`}>
                          Unit price ({currency})
                        </Label>

                        <Input
                          id={`price-${item.id}`}
                          inputMode="decimal"
                          placeholder="0.00"
                          value={line.unitPrice}
                          onChange={(e) =>
                            setLine(item.id, {
                              unitPrice: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`lead-${item.id}`}>
                          Lead time (days)
                        </Label>

                        <Input
                          id={`lead-${item.id}`}
                          inputMode="numeric"
                          value={line.leadTimeDays}
                          onChange={(e) =>
                            setLine(item.id, {
                              leadTimeDays: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`note-${item.id}`}>Item notes</Label>

                      <Input
                        id={`note-${item.id}`}
                        value={line.notes}
                        onChange={(e) =>
                          setLine(item.id, {
                            notes: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* Commercial terms */}
      <section className="space-y-4 rounded-xl border bg-background p-5 shadow-sm">
        <div>
          <h4 className="font-semibold">Commercial terms</h4>

          <p className="mt-1 text-sm text-muted-foreground">
            Provide the commercial terms applicable to your quotation.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="leadTime">Overall lead time (days)</Label>

            <Input
              id="leadTime"
              inputMode="numeric"
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="validUntil">Quotation valid until</Label>

            <Input
              id="validUntil"
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="delivery">Delivery terms</Label>

          <Textarea
            id="delivery"
            value={deliveryTerms}
            onChange={(e) => setDeliveryTerms(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="payment">Payment terms</Label>

          <Textarea
            id="payment"
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes for the buyer</Label>

          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </section>

      {/* Submission */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background p-5 shadow-sm">
        <div>
          <p className="text-xs text-muted-foreground">Estimated total</p>

          <p className="text-lg font-semibold">
            {currency}{" "}
            {estimate.toLocaleString("en", {
              maximumFractionDigits: 4,
            })}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <Button onClick={onSubmit} disabled={pending}>
            {pending
              ? "Submitting…"
              : nextRevision === 1
                ? "Submit quotation"
                : `Submit revision ${nextRevision}`}
          </Button>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="text-sm text-green-700">
              {success}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
