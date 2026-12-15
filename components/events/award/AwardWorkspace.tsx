"use client";

import { useMemo, useState } from "react";

import { AwardHeader } from "./AwardHeader";
import { AwardSummary } from "./AwardSummary";
import { QuotationComparison } from "./QuotationComparison";
import { QuotationDetail } from "./QuotationDetail";
import { AIComparisonCard } from "./AIComparisonCard";
import { AwardSelection } from "./AwardSelection";
import { AwardConfirmationDialog } from "./AwardConfirmationDialog";
import type { getAwardWorkspace } from "@/features/events/server/getAwardWorkspace";

// Derive component data types from the real server query instead of maintaining
// a second, potentially divergent copy of the Prisma result shape.
export type AwardWorkspaceData = NonNullable<
  Awaited<ReturnType<typeof getAwardWorkspace>>
>;
export type AwardSupplier = AwardWorkspaceData["eventSuppliers"][number];
export type AwardQuotation = AwardSupplier["quotations"][number];
export type AwardQuotationLine = AwardQuotation["lines"][number];

export type AwardSubmission = {
  eventId: string;
  eventSupplierId: string;
  quotationId: string;
  decisionRationale: string;
};

type AwardWorkspaceProps = {
  data: AwardWorkspaceData;
  /**
   * Connect this to the award server action when that action is ready.
   * The callback should validate authorization and all event/supplier/quotation
   * relationships again on the server.
   */
  onAward?: (
    input: AwardSubmission,
  ) => Promise<void | { success: boolean; error?: string }>;
};

export function AwardWorkspace({ data, onAward }: AwardWorkspaceProps) {
  const suppliersWithQuotations = useMemo(
    () =>
      data.eventSuppliers.filter((supplier) => supplier.quotations.length > 0),
    [data.eventSuppliers],
  );

  const [selectedEventSupplierId, setSelectedEventSupplierId] =
    useState<string>(suppliersWithQuotations[0]?.id ?? "");

  const selectedSupplier = suppliersWithQuotations.find(
    (supplier) => supplier.id === selectedEventSupplierId,
  );

  const [selectedQuotationId, setSelectedQuotationId] = useState<string>(
    selectedSupplier?.quotations[0]?.id ?? "",
  );

  const selectedQuotation =
    selectedSupplier?.quotations.find(
      (quotation) => quotation.id === selectedQuotationId,
    ) ?? selectedSupplier?.quotations[0];

  function handleQuotationChange(quotationId: string | null) {
    if (quotationId === null) return;

    setSelectedQuotationId(quotationId);
  }

  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const isAlreadyAwarded = data.status === "AWARDED";

  function handleSupplierChange(eventSupplierId: string | null) {
    if (eventSupplierId === null) return;

    setSelectedEventSupplierId(eventSupplierId);

    const supplier = suppliersWithQuotations.find(
      (entry) => entry.id === eventSupplierId,
    );

    setSelectedQuotationId(supplier?.quotations[0]?.id ?? "");
    setSubmissionError(null);
  }

  async function handleConfirmAward(decisionRationale: string) {
    if (!onAward || !selectedSupplier || !selectedQuotation) return;

    setIsSubmitting(true);
    setSubmissionError(null);

    try {
      const result = await onAward({
        eventId: data.id,
        eventSupplierId: selectedSupplier.id,
        quotationId: selectedQuotation.id,
        decisionRationale,
      });

      if (result && !result.success) {
        throw new Error(result.error || "Unable to record the award.");
      }

      setDialogOpen(false);
    } catch (error) {
      setSubmissionError(
        error instanceof Error
          ? error.message
          : "Something went wrong while creating the award.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <AwardHeader event={data} />

      <AwardSummary eventSuppliers={data.eventSuppliers} />

      {isAlreadyAwarded ? (
        <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
          This RFQ has already been awarded. The evaluation workspace is
          read-only. The awarded supplier and decision rationale can be
          displayed here once the award record is included in the workspace
          loader.
        </div>
      ) : (
        <>
          <QuotationComparison
            lots={data.lots}
            eventSuppliers={data.eventSuppliers}
            selectedEventSupplierId={selectedEventSupplierId}
            selectedQuotationId={selectedQuotation?.id ?? ""}
            onSelectQuotation={(eventSupplierId, quotationId) => {
              setSelectedEventSupplierId(eventSupplierId);
              setSelectedQuotationId(quotationId);
            }}
          />

          <AIComparisonCard />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
            <QuotationDetail
              supplier={selectedSupplier}
              quotation={selectedQuotation}
              onSelectRevision={setSelectedQuotationId}
            />

            <AwardSelection
              eventSuppliers={suppliersWithQuotations}
              selectedEventSupplierId={selectedEventSupplierId}
              selectedQuotationId={selectedQuotation?.id ?? ""}
              onSupplierChange={handleSupplierChange}
              onQuotationChange={handleQuotationChange}
              onContinue={() => setDialogOpen(true)}
              canAward={Boolean(selectedSupplier && selectedQuotation)}
            />
          </div>

          {submissionError ? (
            <p role="alert" className="text-sm text-destructive">
              {submissionError}
            </p>
          ) : null}

          {!onAward ? (
            <p className="text-xs text-muted-foreground">
              Award submission is not connected yet. Connect the award server
              action through the <code>onAward</code> prop to enable
              confirmation.
            </p>
          ) : null}
        </>
      )}

      <AwardConfirmationDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        supplierName={selectedSupplier?.supplier.legalName ?? ""}
        quotation={selectedQuotation}
        currency={data.currency}
        isSubmitting={isSubmitting}
        onConfirm={handleConfirmAward}
      />
    </div>
  );
}
