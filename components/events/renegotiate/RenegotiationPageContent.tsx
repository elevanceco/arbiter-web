"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Users,
} from "lucide-react";
import Link from "next/link";

import type { RenegotiationEventData } from "@/features/renegotiate/server/getRenegotiationEvent";
import {
  RenegotiationSupplierForm,
  type SupplierRenegotiationConfig,
} from "./RenegotiationSupplierForm";
import { RenegotiationEventHeader } from "./RenegotiationEventHeader";
import { RenegotiationSupplierCard } from "./RenegotiationSupplierCard";
import {
  RenegotiationReview,
  RenegotiationReviewSupplier,
} from "./RenegotiationReview";

type Props = {
  event: RenegotiationEventData;
};

type Step = "SELECT_SUPPLIERS" | "CONFIGURE" | "REVIEW";

function createInitialSupplierConfig(
  supplier: RenegotiationEventData["suppliers"][number],
): SupplierRenegotiationConfig {
  return {
    deadline: "",
    instructions: "",
    items: supplier.latest.lines.map((line) => ({
      itemId: line.itemId,
      requestedQuantity: line.quotedQuantity,
      targetUnitPrice: "",
    })),
  };
}

export function RenegotiationPageContent({ event }: Props) {
  const [step, setStep] = useState<Step>("SELECT_SUPPLIERS");

  const [selectedSupplierIds, setSelectedSupplierIds] = useState<string[]>([]);

  const [supplierConfigs, setSupplierConfigs] = useState<
    Record<string, SupplierRenegotiationConfig>
  >({});

  const selectedSuppliers = useMemo(
    () =>
      event.suppliers.filter((supplier) =>
        selectedSupplierIds.includes(supplier.eventSupplierId),
      ),
    [event.suppliers, selectedSupplierIds],
  );

  const allRequirementsConfigured = selectedSuppliers.every((supplier) => {
    const config = supplierConfigs[supplier.eventSupplierId];

    if (!config?.deadline) return false;

    if (config.items.length !== supplier.latest.lines.length) {
      return false;
    }

    return config.items.every((item) => {
      const quantity = Number(item.requestedQuantity);

      return (
        item.requestedQuantity.trim() !== "" &&
        Number.isFinite(quantity) &&
        quantity > 0
      );
    });
  });

  function toggleSupplier(eventSupplierId: string) {
    const isSelected = selectedSupplierIds.includes(eventSupplierId);

    if (isSelected) {
      setSelectedSupplierIds((current) =>
        current.filter((id) => id !== eventSupplierId),
      );
      return;
    }

    const supplier = event.suppliers.find(
      (entry) => entry.eventSupplierId === eventSupplierId,
    );

    if (!supplier) return;

    // Initialize only once. Preserve existing edits after deselection/reselection.
    setSupplierConfigs((current) => ({
      ...current,
      [eventSupplierId]:
        current[eventSupplierId] ?? createInitialSupplierConfig(supplier),
    }));

    setSelectedSupplierIds((current) =>
      current.includes(eventSupplierId)
        ? current
        : [...current, eventSupplierId],
    );
  }

  function updateSupplierConfig(
    eventSupplierId: string,
    value: SupplierRenegotiationConfig,
  ) {
    setSupplierConfigs((current) => ({
      ...current,
      [eventSupplierId]: value,
    }));
  }

  function continueToConfiguration() {
    if (selectedSupplierIds.length === 0) return;
    setStep("CONFIGURE");
  }

  const reviewSuppliers: RenegotiationReviewSupplier[] = selectedSuppliers.map(
    (supplier) => {
      const config =
        supplierConfigs[supplier.eventSupplierId] ??
        createInitialSupplierConfig(supplier);

      return {
        eventSupplierId: supplier.eventSupplierId,
        supplierName: supplier.supplierName,
        deadline: config.deadline,
        instructions: config.instructions,
        items: supplier.latest.lines.map((line) => {
          const itemConfig = config.items.find(
            (item) => item.itemId === line.itemId,
          );

          return {
            itemId: line.itemId,
            itemName: line.itemName,
            unit: line.unit,
            originalQuotedQuantity: line.quotedQuantity,
            originalUnitPrice: line.unitPrice,
            requestedQuantity: itemConfig?.requestedQuantity ?? "",
            targetUnitPrice: itemConfig?.targetUnitPrice ?? "",
            currency: supplier.latest.currency,
          };
        }),
      };
    },
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href={`/events/${event.id}`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to RFQ
      </Link>

      <RenegotiationEventHeader event={event} />

      <div className="flex items-center gap-3">
        <StepIndicator
          number={1}
          label="Select suppliers"
          active={step === "SELECT_SUPPLIERS"}
          completed={step === "CONFIGURE"}
        />

        <div className="h-px flex-1 bg-border" />

        <StepIndicator
          number={2}
          label="Configure request"
          active={step === "CONFIGURE"}
          completed={false}
        />

        <div className="h-px flex-1 bg-border" />

        <StepIndicator
          number={3}
          label="Review"
          active={step === "REVIEW"}
          completed={false}
        />
      </div>

      {step === "SELECT_SUPPLIERS" && (
        <section className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                Select suppliers
              </h2>
              <p className="text-sm text-muted-foreground">
                Choose which suppliers you want to request revised quotations
                from.
              </p>
            </div>

            <p className="text-sm text-muted-foreground">
              {selectedSupplierIds.length} of {event.suppliers.length} selected
            </p>
          </div>

          {event.suppliers.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center">
              <p className="font-medium">No quotations received</p>
              <p className="mt-1 text-sm text-muted-foreground">
                There are no submitted supplier quotations available for
                renegotiation.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {event.suppliers.map((supplier) => (
                <RenegotiationSupplierCard
                  key={supplier.eventSupplierId}
                  supplier={supplier}
                  timezone={event.timezone}
                  selected={selectedSupplierIds.includes(
                    supplier.eventSupplierId,
                  )}
                  onToggle={() => toggleSupplier(supplier.eventSupplierId)}
                />
              ))}
            </div>
          )}

          <div className="sticky bottom-4 z-10 rounded-xl border bg-background/95 p-4 shadow-lg backdrop-blur">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-5 w-5 ${
                    selectedSupplierIds.length > 0
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                />
                <div>
                  <p className="text-sm font-medium">
                    {selectedSupplierIds.length} supplier
                    {selectedSupplierIds.length !== 1 ? "s" : ""} selected
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Next, configure each supplier's request.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={selectedSupplierIds.length === 0}
                onClick={continueToConfiguration}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}
      {step === "CONFIGURE" && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Configure renegotiation request
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Set a response deadline and optional instructions for each
              selected supplier.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">
                {selectedSuppliers.length} suppliers
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Individual response deadlines
            </div>
          </div>

          <div className="space-y-4">
            {selectedSuppliers.map((supplier) => (
              <RenegotiationSupplierForm
                key={supplier.eventSupplierId}
                eventSupplierId={supplier.eventSupplierId}
                supplierName={supplier.supplierName}
                value={
                  supplierConfigs[supplier.eventSupplierId] ??
                  createInitialSupplierConfig(supplier)
                }
                items={supplier.latest.lines.map((line) => ({
                  itemId: line.itemId,
                  itemName: line.itemName,
                  unit: line.unit,
                  originalRequestedQuantity: line.requestedQuantity,
                  originalQuotedQuantity: line.quotedQuantity,
                  originalUnitPrice: line.unitPrice,
                  currency: supplier.latest.currency,
                }))}
                onChange={(value) =>
                  updateSupplierConfig(supplier.eventSupplierId, value)
                }
              />
            ))}
          </div>

          <div className="sticky bottom-4 z-10 rounded-xl border bg-background/95 p-4 shadow-lg backdrop-blur">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStep("SELECT_SUPPLIERS")}
                className="inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to suppliers
              </button>

              <div className="flex flex-col gap-2 sm:items-end">
                <p className="text-xs text-muted-foreground">
                  {
                    selectedSuppliers.filter(
                      (supplier) =>
                        supplierConfigs[supplier.eventSupplierId]?.deadline,
                    ).length
                  }{" "}
                  of {selectedSuppliers.length} deadlines configured
                </p>

                <button
                  type="button"
                  disabled={!allRequirementsConfigured}
                  onClick={() => setStep("REVIEW")}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continue to review
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {step === "REVIEW" && (
        <RenegotiationReview
          suppliers={reviewSuppliers}
          onBack={() => setStep("CONFIGURE")}
        />
      )}
    </div>
  );
}

function StepIndicator({
  number,
  label,
  active,
  completed,
}: {
  number: number;
  label: string;
  active: boolean;
  completed: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
          active || completed
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {completed ? <CheckCircle2 className="h-4 w-4" /> : number}
      </span>

      <span
        className={`hidden text-sm font-medium sm:inline ${
          active ? "text-foreground" : "text-muted-foreground"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
