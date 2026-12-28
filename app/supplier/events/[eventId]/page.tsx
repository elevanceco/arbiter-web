import "server-only";

import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Package,
  ShieldCheck,
} from "lucide-react";

import { prisma } from "@/lib/db/prisma";

import type { SourcingEventStatus } from "@/lib/generated/prisma/enums";
import {
  getSupplierQuotationContext,
  hasDueDatePassed,
  isOpenForQuotations,
  isSupplierEligible,
} from "@/features/supplier/context/quotationContext";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import SupplierWorkspaceFooter from "@/components/supplier/SupplierWorkspaceFooter";
import SupplierWorkspaceHeader from "@/components/supplier/SupplierWorkspaceHeader";
import SupplierWelcome from "@/components/supplier/SupplierWorkspaceWelcome";
import { EventStatusBadge } from "@/components/events/EventStatusBadge";
import { getSupplierRenegotiationContext } from "@/features/supplier/context/renegotiationContext";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageProps = {
  params: Promise<{
    eventId: string;
  }>;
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

const statusInfo: Record<
  SourcingEventStatus,
  { label: string; message: string }
> = {
  DRAFT: {
    label: "Draft",
    message:
      "This RFQ is still being prepared by the buyer. Quotation submission is not yet available.",
  },
  SCHEDULED: {
    label: "Scheduled",
    message:
      "This RFQ is scheduled but has not started yet. You'll be able to submit your quotation once it opens.",
  },
  INVITATION_PENDING: {
    label: "Invitation Pending",
    message:
      "You've been invited to this RFQ. Review the requested items below and prepare your quotation. Submission will become available once the buyer opens the RFQ.",
  },
  OPEN: {
    label: "Open",
    message:
      "This RFQ is open. Review the requested items and prepare your quotation before the submission deadline.",
  },
  ROUND_CLOSED: {
    label: "Round Closed",
    message:
      "This round is closed and quotation submission is no longer available. The buyer is reviewing the submitted quotations.",
  },
  CLOSED: {
    label: "Closed",
    message:
      "This RFQ is closed and quotation submission is no longer available. The buyer is finalizing the award decision.",
  },
  AWARDED: {
    label: "Awarded",
    message: "The buyer has completed the award process for this RFQ.",
  },
  CANCELLED: {
    label: "Cancelled",
    message: "This RFQ has been cancelled by the buyer.",
  },
};

const dueDatePassedInfo = {
  label: "Due Date Passed",
  message:
    "The submission deadline for this RFQ has passed. You can no longer submit or revise your quotation. You can still review the requested items below.",
};

export default async function SupplierEventPage({ params }: PageProps) {
  const { eventId } = await params;

  const ctx = await getSupplierQuotationContext(eventId);

  if (!ctx) {
    redirect("/supplier/invitations/unavailable");
  }

  const supplier = await prisma.supplier.findUnique({
    where: {
      id: ctx.supplierId,
    },
    select: {
      legalName: true,
      contactName: true,
    },
  });

  // Load only this RFQ's details.
  const event = await prisma.sourcingEvent.findUnique({
    where: {
      id: eventId,
    },
    select: {
      id: true,
      roundNumber: true,
      title: true,
      description: true,
      referenceCode: true,
      status: true,
      currency: true,
      timezone: true,
      startsAt: true,
      endsAt: true,

      lots: {
        orderBy: {
          order: "asc",
        },
        select: {
          id: true,
          name: true,
          description: true,
          items: {
            orderBy: {
              order: "asc",
            },
            select: {
              id: true,
              name: true,
              description: true,
              quantity: true,
              unit: true,
              specification: true,
            },
          },
        },
      },
    },
  });

  if (!event || event.status === "CANCELLED") {
    redirect("/supplier/invitations/unavailable");
  }

  const dueDatePassed = hasDueDatePassed(event);

  const isOpenButPastDue = event.status === "OPEN" && dueDatePassed;

  const info = isOpenButPastDue ? dueDatePassedInfo : statusInfo[event.status];

  const canSubmitQuotation =
    isOpenForQuotations(event) &&
    isSupplierEligible(ctx.supplierStatus) &&
    !dueDatePassed;

  const canViewQuotation =
    !canSubmitQuotation &&
    (event.status === "CLOSED" || event.status === "AWARDED");

  // Fetch renegotiation requests
  const {
    isRenegotiation,
    hasActiveRenegotiation,
    isRenegotiationOpen,
    renegotiationRequest,
    renegotiationItems,
  } = await getSupplierRenegotiationContext({
    eventSupplierId: ctx.eventSupplierId,
    eventStatus: event.status,
    roundNumber: event.roundNumber,
  });

  // Validate award
  const isAwarded = event.status === "AWARDED";

  const award = isAwarded
    ? await prisma.award.findUnique({
        where: {
          eventId: event.id,
        },
        select: {
          eventSupplierId: true,
        },
      })
    : null;

  const isAwardWinner =
    isAwarded && award?.eventSupplierId === ctx.eventSupplierId;

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <SupplierWorkspaceHeader />

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <SupplierWelcome
          contactName={supplier?.contactName}
          companyName={supplier?.legalName}
          isRenegotiation={isRenegotiation}
          isAwarded={isAwarded}
          isAwardWinner={isAwardWinner}
        />

        {/* RFQ heading */}
        <section className="rounded-xl border bg-background p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            {isOpenButPastDue ? (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                Due Date Passed
              </span>
            ) : (
              <EventStatusBadge status={event.status} />
            )}

            {event.referenceCode && (
              <span className="text-xs text-muted-foreground">
                Reference: {event.referenceCode}
              </span>
            )}
          </div>

          <div className="mt-1 flex items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              {event.title}
            </h2>

            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300">
              ROUND {event.roundNumber}
            </span>
          </div>

          {event.description && (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {event.description}
            </p>
          )}

          {isOpenButPastDue ? (
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-amber-700 dark:text-amber-400" />

                <p className="font-semibold text-amber-900 dark:text-amber-300">
                  The quotation deadline has passed
                </p>
              </div>

              <p className="mt-2 text-sm leading-6 text-amber-800 dark:text-amber-200">
                {info.message}
              </p>
            </div>
          ) : isRenegotiation ? (
            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />

                <p className="font-semibold text-blue-900 dark:text-blue-300">
                  The buyer has requested a renegotiation
                </p>
              </div>

              <p className="mt-2 text-sm leading-6 text-blue-800 dark:text-blue-200">
                The buyer has reviewed your previous quotation and would like
                you to reconsider some of your commercial terms. Please review
                the requested changes below and submit your revised quotation.
              </p>
            </div>
          ) : (
            <div className="mt-6 rounded-lg bg-muted/50 p-4">
              <p className="text-sm font-medium">{info.message}</p>
            </div>
          )}

          {(canSubmitQuotation || canViewQuotation) && (
            <div className="mt-4">
              <Button>
                <Link
                  href={`/supplier/events/${event.id}/quotation`}
                  className="flex items-center"
                >
                  {canSubmitQuotation
                    ? "Prepare quotation"
                    : "View my quotation"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          )}

          {(event.startsAt || event.endsAt) && (
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
              {event.startsAt && (
                <div className="flex items-start gap-2">
                  <CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Starts</p>
                    <p className="text-sm font-medium">
                      {formatDate(event.startsAt, event.timezone)}
                    </p>
                  </div>
                </div>
              )}

              {event.endsAt && (
                <div className="flex items-start gap-2">
                  <CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Ends</p>
                    <p className="text-sm font-medium">
                      {formatDate(event.endsAt, event.timezone)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Requested items */}
        <section className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold">Requested items</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Review the items and specifications requested by the buyer.
            </p>
          </div>

          {event.lots.length === 0 ? (
            <div className="rounded-xl border bg-background px-6 py-12 text-center">
              <Package className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">
                No items have been added yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Please contact the buyer if you believe this is unexpected.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {event.lots.map((lot, lotIndex) => (
                <div
                  key={lot.id}
                  className="overflow-hidden rounded-xl border bg-background shadow-sm"
                >
                  <div className="border-b px-5 py-4">
                    <p className="text-xs font-medium text-muted-foreground">
                      LOT {lotIndex + 1}
                    </p>

                    <h4 className="mt-1 font-semibold">{lot.name}</h4>

                    {lot.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {lot.description}
                      </p>
                    )}
                  </div>

                  {lot.items.length === 0 ? (
                    <p className="px-5 py-6 text-sm text-muted-foreground">
                      No items in this lot.
                    </p>
                  ) : (
                    <div className="divide-y">
                      {lot.items.map((item, itemIndex) => (
                        <div key={item.id} className="px-5 py-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">
                                Item {itemIndex + 1}
                              </p>

                              <p className="mt-1 font-medium">{item.name}</p>

                              {item.description && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {item.description}
                                </p>
                              )}
                            </div>

                            <div className="shrink-0 text-right">
                              <p className="text-xs text-muted-foreground">
                                Requested quantity
                              </p>
                              <p className="mt-1 text-sm font-medium">
                                {item.quantity.toString()} {item.unit}
                              </p>
                            </div>
                          </div>

                          {item.specification && (
                            <div className="mt-4 rounded-lg bg-muted/50 p-3">
                              <p className="text-xs font-medium text-muted-foreground">
                                Specifications
                              </p>
                              <p className="mt-1 whitespace-pre-wrap text-sm">
                                {item.specification}
                              </p>
                            </div>
                          )}

                          {isRenegotiation && (
                            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900 dark:bg-blue-950/20">
                              <div className="mb-3 flex items-center gap-2">
                                <Package className="h-4 w-4 text-blue-600" />

                                <p className="text-sm font-semibold">
                                  Buyer's renegotiation request
                                </p>
                              </div>

                              {(() => {
                                const requestItem = renegotiationItems.get(
                                  item.id,
                                );

                                if (!requestItem) {
                                  return (
                                    <p className="text-sm text-muted-foreground">
                                      No specific changes have been requested
                                      for this item.
                                    </p>
                                  );
                                }

                                return (
                                  <div className="space-y-4">
                                    <div>
                                      <p className="text-xs font-medium text-muted-foreground">
                                        Your previous quotation
                                      </p>

                                      <div className="mt-2 grid grid-cols-2 gap-3">
                                        <div>
                                          <p className="text-xs text-muted-foreground">
                                            Quantity
                                          </p>
                                          <p className="font-medium">
                                            {requestItem.originalQuotedQuantity.toString()}{" "}
                                            {requestItem.unit}
                                          </p>
                                        </div>

                                        <div>
                                          <p className="text-xs text-muted-foreground">
                                            Unit price
                                          </p>
                                          <p className="font-medium">
                                            {requestItem.currency}{" "}
                                            {requestItem.originalUnitPrice.toString()}
                                          </p>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="border-t border-blue-200 pt-3 dark:border-blue-900">
                                      <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                                        Buyer's requested terms
                                      </p>

                                      <div className="mt-2 grid grid-cols-2 gap-3">
                                        <div>
                                          <p className="text-xs text-muted-foreground">
                                            Requested quantity
                                          </p>
                                          <p className="font-semibold">
                                            {requestItem.requestedQuantity !==
                                            null
                                              ? `${requestItem.requestedQuantity.toString()} ${requestItem.unit}`
                                              : "No change requested"}
                                          </p>
                                        </div>

                                        <div>
                                          <p className="text-xs text-muted-foreground">
                                            Target unit price
                                          </p>
                                          <p className="font-semibold">
                                            {requestItem.targetUnitPrice !==
                                            null
                                              ? `${requestItem.currency} ${requestItem.targetUnitPrice.toString()}`
                                              : "No target specified"}
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {isRenegotiation && renegotiationRequest && (
          <section className="rounded-xl border bg-background p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-muted-foreground" />

              <h3 className="font-semibold">Renegotiation instructions</h3>
            </div>

            {renegotiationRequest.instructions ? (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {renegotiationRequest.instructions}
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                The buyer has not provided additional instructions.
              </p>
            )}

            <div className="mt-5 border-t pt-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />

                <div>
                  <p className="text-xs text-muted-foreground">
                    Revised quotation deadline
                  </p>

                  <p className="text-sm font-semibold">
                    {formatDate(renegotiationRequest.deadline, event.timezone)}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Footer */}
        <SupplierWorkspaceFooter />
      </div>
    </main>
  );
}
