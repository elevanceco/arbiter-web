import "server-only";

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { prisma } from "@/lib/db/prisma";

import {
  getSupplierQuotationContext,
  isOpenForQuotations,
  isSupplierEligible,
} from "@/features/supplier/context/quotationContext";

import { getSupplierRenegotiationContext } from "@/features/supplier/context/renegotiationContext";

import { QuotationForm } from "@/components/supplier/QuotationForm";
import SupplierWorkspaceHeader from "@/components/supplier/SupplierWorkspaceHeader";
import SupplierWorkspaceFooter from "@/components/supplier/SupplierWorkspaceFooter";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageProps = {
  params: Promise<{ eventId: string }>;
};

function formatDate(date: Date, timezone: string) {
  try {
    return new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timezone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }
}

export default async function SupplierQuotationPage({ params }: PageProps) {
  const { eventId } = await params;

  // Session → invitation → event supplier, validated against this event.
  const ctx = await getSupplierQuotationContext(eventId);

  if (!ctx) {
    redirect("/supplier/invitations/unavailable");
  }

  const [supplier, event] = await Promise.all([
    prisma.supplier.findUnique({
      where: {
        id: ctx.supplierId,
      },
      select: {
        legalName: true,
        contactName: true,
      },
    }),

    prisma.sourcingEvent.findUnique({
      where: {
        id: eventId,
      },
      select: {
        id: true,
        title: true,
        roundNumber: true,
        status: true,
        currency: true,
        timezone: true,
        endsAt: true,
        lots: {
          orderBy: {
            order: "asc",
          },
          select: {
            id: true,
            name: true,
            items: {
              orderBy: {
                order: "asc",
              },
              select: {
                id: true,
                name: true,
                quantity: true,
                unit: true,
                specification: true,
              },
            },
          },
        },
      },
    }),
  ]);

  if (!event || event.status === "CANCELLED") {
    redirect("/supplier/invitations/unavailable");
  }

  // Only this supplier's own quotation history.
  const history = await prisma.quotation.findMany({
    where: {
      eventSupplierId: ctx.eventSupplierId,
    },
    orderBy: {
      revisionNumber: "desc",
    },
    select: {
      id: true,
      revisionNumber: true,
      submittedAt: true,
      currency: true,
      totalAmount: true,
      leadTimeDays: true,
      validUntil: true,
      deliveryTerms: true,
      paymentTerms: true,
      notes: true,
      lines: {
        select: {
          itemId: true,
          quotedQuantity: true,
          unitPrice: true,
          leadTimeDays: true,
          notes: true,
        },
      },
    },
  });

  const latest = history[0] ?? null;

  // Retrieve renegotiation information for this supplier and round.
  const {
    isRenegotiation,
    isRenegotiationOpen,
    renegotiationRequest,
    renegotiationItems,
  } = await getSupplierRenegotiationContext({
    eventSupplierId: ctx.eventSupplierId,
    eventStatus: event.status,
    roundNumber: event.roundNumber,
  });

  // A renegotiation round requires an active, unexpired request.
  const canSubmit =
    isOpenForQuotations(event) &&
    isSupplierEligible(ctx.supplierStatus) &&
    (!isRenegotiation || isRenegotiationOpen);

  const isRenegotiationUnavailable = isRenegotiation && !isRenegotiationOpen;

  // Prepare serializable lot/item data for the client-side form.
  const lots = event.lots.map((lot) => ({
    id: lot.id,
    name: lot.name,
    items: lot.items.map((item) => {
      const requested = renegotiationItems.get(item.id);

      return {
        id: item.id,
        name: item.name,
        unit: item.unit,
        quantity: item.quantity.toString(),
        specification: item.specification,

        renegotiation: requested
          ? {
              requestedQuantity:
                requested.requestedQuantity?.toString() ||
                requested.originalQuotedQuantity.toString(),
              targetUnitPrice:
                requested.targetUnitPrice?.toString() ||
                requested.originalUnitPrice.toString(),
              originalQuotedQuantity:
                requested.originalQuotedQuantity.toString(),
              originalUnitPrice: requested.originalUnitPrice.toString(),
              currency: requested.currency,
              unit: requested.unit,
            }
          : null,
      };
    }),
  }));

  // Keep the previous quotation as the initial form values.
  // Do not silently replace them with the buyer's requested terms.
  const defaults = latest
    ? {
        leadTimeDays: latest.leadTimeDays,
        validUntil: latest.validUntil?.toISOString().slice(0, 10) ?? "",
        deliveryTerms: latest.deliveryTerms ?? "",
        paymentTerms: latest.paymentTerms ?? "",
        notes: latest.notes ?? "",
        lines: Object.fromEntries(
          latest.lines.map((line) => [
            line.itemId,
            {
              quotedQuantity: line.quotedQuantity.toString(),
              unitPrice: line.unitPrice.toString(),
              leadTimeDays: line.leadTimeDays,
              notes: line.notes ?? "",
            },
          ]),
        ),
      }
    : undefined;

  return (
    <main className="min-h-screen bg-background">
      <SupplierWorkspaceHeader />

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <Link
          href={`/supplier/events/${eventId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to RFQ
        </Link>

        {/* RFQ and supplier information */}
        <section className="rounded-xl border bg-background p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">
                {supplier?.legalName && (
                  <span className="font-medium text-foreground">
                    {supplier.legalName}
                  </span>
                )}

                {supplier?.contactName && supplier?.legalName && " · "}

                {supplier?.contactName}
              </p>

              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                {isRenegotiation
                  ? "Prepare your revised quotation"
                  : latest
                    ? "Revise your quotation"
                    : "Prepare your quotation"}
              </h2>

              <div className="mt-1 flex items-center gap-2">
                <p className="text-sm text-muted-foreground">{event.title}</p>

                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300">
                  ROUND {event.roundNumber}
                </span>
              </div>
            </div>
          </div>

          {/* Renegotiation information */}
          {isRenegotiation ? (
            <div className="mt-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    Quotation renegotiation · Round {event.roundNumber}
                  </p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    The buyer has requested a revised quotation from you. Please
                    review the requested changes before submitting.
                  </p>

                  {renegotiationRequest?.deadline && (
                    <p className="mt-3 text-sm">
                      Response deadline:{" "}
                      <span className="font-medium">
                        {formatDate(
                          renegotiationRequest.deadline,
                          event.timezone,
                        )}
                      </span>
                    </p>
                  )}

                  {renegotiationRequest?.instructions && (
                    <div className="mt-3 border-t border-primary/10 pt-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Buyer instructions
                      </p>

                      <p className="mt-1 whitespace-pre-wrap text-sm">
                        {renegotiationRequest.instructions}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : event.endsAt ? (
            <div className="mt-6 rounded-lg bg-muted/50 p-4">
              <p className="text-sm">
                Submissions close{" "}
                <span className="font-medium">
                  {formatDate(event.endsAt, event.timezone)}
                </span>
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                Each submission is saved as a separate quotation revision.
              </p>
            </div>
          ) : null}
        </section>

        {/* Quotation form or unavailable state */}
        {canSubmit ? (
          <QuotationForm
            eventId={event.id}
            currency={event.currency}
            lots={lots}
            defaults={defaults}
            nextRevision={(latest?.revisionNumber ?? 0) + 1}
          />
        ) : (
          <section className="rounded-xl border bg-muted/50 p-6">
            <p className="text-sm font-medium">
              {isRenegotiationUnavailable
                ? "This renegotiation request is no longer available for submission."
                : latest
                  ? "This RFQ is no longer accepting quotations."
                  : "This RFQ is not accepting quotations right now."}
            </p>

            {latest && (
              <p className="mt-1 text-sm text-muted-foreground">
                You can still review your previous submissions below.
              </p>
            )}
          </section>
        )}

        {/* Quotation history */}
        <section className="space-y-3">
          <div>
            <h3 className="text-lg font-semibold">Your submissions</h3>

            <p className="mt-1 text-sm text-muted-foreground">
              Your previous quotation submissions and revisions.
            </p>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You haven't submitted a quotation yet.
            </p>
          ) : (
            <div className="divide-y rounded-xl border bg-background shadow-sm">
              {history.map((quotation) => (
                <div
                  key={quotation.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-medium">
                      Revision {quotation.revisionNumber}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Submitted{" "}
                      {formatDate(quotation.submittedAt, event.timezone)}
                    </p>
                  </div>

                  <p className="text-sm font-medium">
                    {quotation.currency} {quotation.totalAmount.toString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <SupplierWorkspaceFooter />
    </main>
  );
}
