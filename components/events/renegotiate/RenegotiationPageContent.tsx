"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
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
  RenegotiationReviewSharedItem,
  RenegotiationReviewSupplier,
} from "./RenegotiationReview";
import { createRenegotiationRequests } from "@/features/renegotiate/server/createRenegotiationRequests";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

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
      requestedQuantity: line.requestedQuantity,
      targetUnitPrice: "",
    })),
  };
}

export type SharedRenegotiationItemConfig = {
  itemId: string;
  requestedQuantity: string;
  targetUnitPrice: string;
};

export type SharedRenegotiationConfig = {
  deadline: string;
  instructions: string;
  items: SharedRenegotiationItemConfig[];
};

type RenegotiationConfigurationMode = "INDIVIDUAL" | "SHARED";

type SharedItemReference = {
  itemId: string;
  itemName: string;
  unit: string;
  suppliers: {
    eventSupplierId: string;
    supplierName: string;
    originalRequestedQuantity: string;
    originalQuotedQuantity: string;
    originalUnitPrice: string;
    currency: string;
  }[];
};

export function RenegotiationPageContent({ event }: Props) {
  const router = useRouter();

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

  const sharedItems = useMemo<SharedItemReference[]>(() => {
    const itemMap = new Map<string, SharedItemReference>();

    for (const supplier of selectedSuppliers) {
      for (const line of supplier.latest.lines) {
        const existing = itemMap.get(line.itemId);

        const supplierQuote = {
          eventSupplierId: supplier.eventSupplierId,
          supplierName: supplier.supplierName,
          originalRequestedQuantity: line.requestedQuantity,
          originalQuotedQuantity: line.quotedQuantity,
          originalUnitPrice: line.unitPrice,
          currency: supplier.latest.currency,
        };

        if (existing) {
          existing.suppliers.push(supplierQuote);
        } else {
          itemMap.set(line.itemId, {
            itemId: line.itemId,
            itemName: line.itemName,
            unit: line.unit,
            suppliers: [supplierQuote],
          });
        }
      }
    }

    return Array.from(itemMap.values());
  }, [selectedSuppliers]);

  useEffect(() => {
    setSharedConfig((current) => {
      const existingItemIds = new Set(current.items.map((item) => item.itemId));

      const newItems = sharedItems
        .filter((item) => !existingItemIds.has(item.itemId))
        .map((item) => ({
          itemId: item.itemId,
          requestedQuantity: item.suppliers[0]?.originalRequestedQuantity ?? "",
          targetUnitPrice: "",
        }));

      const validItemIds = new Set(sharedItems.map((item) => item.itemId));

      return {
        ...current,
        items: [
          ...current.items.filter((item) => validItemIds.has(item.itemId)),
          ...newItems,
        ],
      };
    });
  }, [sharedItems]);

  const [configurationMode, setConfigurationMode] =
    useState<RenegotiationConfigurationMode>("INDIVIDUAL");

  const [sharedConfig, setSharedConfig] = useState<SharedRenegotiationConfig>({
    deadline: "",
    instructions: "",
    items: [],
  });

  const isValidOptionalQuantity = (value: string) => {
    // Blank is allowed.
    if (value.trim() === "") return true;

    const quantity = Number(value);

    // If provided, quantity must be a finite positive number.
    return Number.isFinite(quantity) && quantity > 0;
  };

  const isValidOptionalPrice = (value: string) => {
    if (value.trim() === "") return true;

    const price = Number(value);
    return Number.isFinite(price) && price > 0;
  };

  const allRequirementsConfigured =
    configurationMode === "INDIVIDUAL"
      ? selectedSuppliers.every((supplier) => {
          const config = supplierConfigs[supplier.eventSupplierId];

          if (!config?.deadline) return false;

          if (config.items.length !== supplier.latest.lines.length) {
            return false;
          }

          return config.items.every(
            (item) =>
              isValidOptionalQuantity(item.requestedQuantity) &&
              isValidOptionalPrice(item.targetUnitPrice),
          );
        })
      : sharedConfig.deadline.trim() !== "" &&
        sharedConfig.items.length === sharedItems.length &&
        sharedConfig.items.every(
          (item) =>
            isValidOptionalQuantity(item.requestedQuantity) &&
            isValidOptionalPrice(item.targetUnitPrice),
        );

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

  function updateSharedItem(
    itemId: string,
    field: "requestedQuantity" | "targetUnitPrice",
    value: string,
  ) {
    setSharedConfig((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.itemId === itemId ? { ...item, [field]: value } : item,
      ),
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

  const reviewSharedItems: RenegotiationReviewSharedItem[] = sharedItems.map(
    (item) => {
      const config = sharedConfig.items.find(
        (entry) => entry.itemId === item.itemId,
      );

      return {
        itemId: item.itemId,
        itemName: item.itemName,
        unit: item.unit,
        requestedQuantity: config?.requestedQuantity ?? "",
        targetUnitPrice: config?.targetUnitPrice ?? "",
        suppliers: item.suppliers,
      };
    },
  );

  function optionalNumber(value: string): string | null {
    return value.trim() === "" ? null : value.trim();
  }

  function buildSubmissionPayload() {
    return {
      eventId: event.id,
      suppliers: selectedSuppliers.map((supplier) => {
        if (configurationMode === "INDIVIDUAL") {
          const config = supplierConfigs[supplier.eventSupplierId];

          return {
            eventSupplierId: supplier.eventSupplierId,
            deadline: config.deadline,
            instructions: config.instructions.trim() || null,
            items: supplier.latest.lines.map((line) => {
              const itemConfig = config.items.find(
                (item) => item.itemId === line.itemId,
              );

              return {
                itemId: line.itemId,
                requestedQuantity: optionalNumber(
                  itemConfig?.requestedQuantity ?? "",
                ),
                targetUnitPrice: optionalNumber(
                  itemConfig?.targetUnitPrice ?? "",
                ),
              };
            }),
          };
        }

        // Shared configuration still creates a separate request
        // containing only the items this supplier actually quoted.
        return {
          eventSupplierId: supplier.eventSupplierId,
          deadline: sharedConfig.deadline,
          instructions: sharedConfig.instructions.trim() || null,
          items: supplier.latest.lines.map((line) => {
            const itemConfig = sharedConfig.items.find(
              (item) => item.itemId === line.itemId,
            );

            return {
              itemId: line.itemId,
              requestedQuantity: optionalNumber(
                itemConfig?.requestedQuantity ?? "",
              ),
              targetUnitPrice: optionalNumber(
                itemConfig?.targetUnitPrice ?? "",
              ),
            };
          }),
        };
      }),
    };
  }

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit() {
    if (isSubmitting || !allRequirementsConfigured) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const payload = buildSubmissionPayload();

      const result = await createRenegotiationRequests(payload);

      if (!result.success) {
        setSubmitError(
          result.error || "An unknown error occurred. Please try again.",
        );
        return;
      }

      if (result.warning) {
        toast.warning("Renegotiation requests created", {
          description: result.warning,
        });
      } else {
        toast.success("Renegotiation requests sent", {
          description: `${result.sentCount ?? 0} supplier email(s) sent successfully.`,
        });
      }

      router.push(`/events/${event.id}`);
    } catch (error) {
      console.error("Failed to create renegotiation requests:", error);

      setSubmitError(
        "Something went wrong while sending the requests. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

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
              Choose whether to configure the request individually or apply the
              same requirements to all selected suppliers.
            </p>
          </div>

          <div className="rounded-xl border bg-muted/30 p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">
                {selectedSuppliers.length} selected suppliers
              </span>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-background p-4">
              <input
                type="checkbox"
                checked={configurationMode === "SHARED"}
                onChange={(e) =>
                  setConfigurationMode(
                    e.target.checked ? "SHARED" : "INDIVIDUAL",
                  )
                }
                className="mt-1 h-4 w-4 accent-primary"
              />

              <div>
                <p className="text-sm font-medium">Use shared configuration</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Set the deadline, instructions, quantities and target prices
                  once for all selected suppliers. Items are shared only where
                  suppliers have quoted them.
                </p>
              </div>
            </label>
          </div>

          {configurationMode === "INDIVIDUAL" ? (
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
          ) : (
            <div className="rounded-xl border bg-card p-4 sm:p-5 space-y-6">
              <div>
                <h3 className="font-semibold">All Selected Suppliers</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  These requirements will apply to every selected supplier.
                  Item-specific requests are only sent to suppliers who quoted
                  the corresponding item.
                </p>
              </div>

              {/* Shared deadline */}
              <div className="space-y-2">
                <label
                  htmlFor="shared-deadline"
                  className="flex items-center gap-2 text-sm font-medium"
                >
                  <CalendarDays className="h-4 w-4 text-muted-foreground" />
                  Response deadline
                  <span className="text-destructive">*</span>
                </label>

                <input
                  id="shared-deadline"
                  type="date"
                  required
                  value={sharedConfig.deadline}
                  onChange={(e) =>
                    setSharedConfig((current) => ({
                      ...current,
                      deadline: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:max-w-xs"
                />

                <p className="text-xs text-muted-foreground">
                  One deadline for all selected suppliers.
                </p>
              </div>

              {/* Shared item requirements */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <ClipboardList className="h-4 w-4 text-muted-foreground" />
                    Item requirements ({sharedItems.length})
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Configure each unique quoted item once.
                  </p>
                </div>

                {sharedItems.map((item) => {
                  const config = sharedConfig.items.find(
                    (entry) => entry.itemId === item.itemId,
                  );

                  if (!config) return null;

                  return (
                    <div
                      key={item.itemId}
                      className="rounded-lg border bg-background p-4"
                    >
                      <div className="mb-4">
                        <h4 className="text-sm font-semibold">
                          {item.itemName}
                        </h4>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.suppliers.length} of {selectedSuppliers.length}{" "}
                          selected suppliers quoted this item
                        </p>

                        <div className="mt-3 space-y-2">
                          {item.suppliers.map((supplier) => (
                            <div
                              key={supplier.eventSupplierId}
                              className="rounded-md bg-muted/50 px-3 py-2 text-xs"
                            >
                              <p className="font-medium text-foreground">
                                {supplier.supplierName}
                              </p>
                              <p className="mt-1 text-muted-foreground">
                                Quoted: {supplier.originalQuotedQuantity}{" "}
                                {item.unit} · Original price:{" "}
                                {supplier.currency} {supplier.originalUnitPrice}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <label
                            htmlFor={`shared-quantity-${item.itemId}`}
                            className="text-sm font-medium"
                          >
                            Requested quantity
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                              (Optional)
                            </span>
                          </label>

                          <div className="flex">
                            <input
                              id={`shared-quantity-${item.itemId}`}
                              type="number"
                              min="0.0001"
                              step="any"
                              value={config.requestedQuantity}
                              onChange={(e) =>
                                updateSharedItem(
                                  item.itemId,
                                  "requestedQuantity",
                                  e.target.value,
                                )
                              }
                              className="min-w-0 flex-1 rounded-l-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                            <span className="inline-flex items-center rounded-r-lg border border-l-0 bg-muted px-3 text-sm text-muted-foreground">
                              {item.unit}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label
                            htmlFor={`shared-target-${item.itemId}`}
                            className="text-sm font-medium"
                          >
                            Target unit price
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                              (Optional)
                            </span>
                          </label>

                          <input
                            id={`shared-target-${item.itemId}`}
                            type="number"
                            min="0"
                            step="any"
                            value={config.targetUnitPrice}
                            onChange={(e) =>
                              updateSharedItem(
                                item.itemId,
                                "targetUnitPrice",
                                e.target.value,
                              )
                            }
                            placeholder="No target"
                            className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {sharedItems.length === 0 && (
                  <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                    No quoted items are available for the selected suppliers.
                  </p>
                )}
              </div>

              {/* Shared instructions */}
              <div className="space-y-2">
                <label
                  htmlFor="shared-instructions"
                  className="flex items-center gap-2 text-sm font-medium"
                >
                  <ClipboardList className="h-4 w-4 text-muted-foreground" />
                  Instructions
                  <span className="text-xs font-normal text-muted-foreground">
                    (Optional)
                  </span>
                </label>

                <textarea
                  id="shared-instructions"
                  rows={4}
                  value={sharedConfig.instructions}
                  onChange={(e) =>
                    setSharedConfig((current) => ({
                      ...current,
                      instructions: e.target.value,
                    }))
                  }
                  placeholder="Explain what you'd like suppliers to review or revise..."
                  className="w-full resize-y rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          )}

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
                  {configurationMode === "INDIVIDUAL" ? (
                    <>
                      {
                        selectedSuppliers.filter(
                          (supplier) =>
                            supplierConfigs[supplier.eventSupplierId]?.deadline,
                        ).length
                      }{" "}
                      of {selectedSuppliers.length} deadlines configured
                    </>
                  ) : sharedConfig.deadline ? (
                    "Deadline Configured"
                  ) : (
                    "No Deadline Configured"
                  )}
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
          mode={configurationMode}
          suppliers={reviewSuppliers}
          shared={{
            supplierCount: selectedSuppliers.length,
            deadline: sharedConfig.deadline,
            instructions: sharedConfig.instructions,
            items: reviewSharedItems,
          }}
          onBack={() => setStep("CONFIGURE")}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitError={submitError}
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
