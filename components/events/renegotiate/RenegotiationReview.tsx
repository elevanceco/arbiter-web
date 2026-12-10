"use client";

import {
  ArrowLeft,
  CalendarDays,
  FileText,
  Package,
  Users,
} from "lucide-react";

export type RenegotiationReviewSupplierItem = {
  itemId: string;
  itemName: string;
  unit: string;
  originalQuotedQuantity: string;
  originalUnitPrice: string;
  requestedQuantity: string;
  targetUnitPrice: string;
  currency: string;
};

export type RenegotiationReviewSupplier = {
  eventSupplierId: string;
  supplierName: string;
  deadline: string;
  instructions: string;
  items: RenegotiationReviewSupplierItem[];
};

export type RenegotiationReviewSharedItem = {
  itemId: string;
  itemName: string;
  unit: string;
  requestedQuantity: string;
  targetUnitPrice: string;
  suppliers: {
    eventSupplierId: string;
    supplierName: string;
    originalQuotedQuantity: string;
    originalUnitPrice: string;
    currency: string;
  }[];
};

type SharedReviewData = {
  supplierCount: number;
  deadline: string;
  instructions: string;
  items: RenegotiationReviewSharedItem[];
};

type Props = {
  mode: "INDIVIDUAL" | "SHARED";
  suppliers: RenegotiationReviewSupplier[];
  shared: SharedReviewData;
  onBack: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  submitError: string | null;
};

function formatDeadline(date: string) {
  if (!date) return "Not configured";

  // Keep the date-only value as a date. Avoid parsing it as a UTC instant.
  const [year, month, day] = date.split("-").map(Number);

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function formatAmount(value: string, currency: string) {
  if (value.trim() === "") return "—";

  return `${currency} ${value}`;
}

export function RenegotiationReview({
  mode,
  suppliers,
  shared,
  onBack,
  onSubmit,
  isSubmitting,
  submitError,
}: Props) {
  if (mode === "SHARED") {
    return (
      <SharedReview
        shared={shared}
        onBack={onBack}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        submitError={submitError}
      />
    );
  }

  const configuredCount = suppliers.filter(
    (supplier) => supplier.deadline.trim().length > 0,
  ).length;

  const totalItems = suppliers.reduce(
    (total, supplier) => total + supplier.items.length,
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          Review renegotiation request
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Review the suppliers and revised quotation requirements before
          proceeding.
        </p>
      </div>

      {/* Summary */}
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-gray-100 p-2">
              <Users className="h-5 w-5 text-gray-600" />
            </div>

            <div>
              <p className="text-sm font-medium text-gray-900">
                {suppliers.length} selected suppliers
              </p>
              <p className="text-xs text-gray-500">
                {configuredCount} of {suppliers.length} deadlines configured
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-gray-100 p-2">
              <Package className="h-5 w-5 text-gray-600" />
            </div>

            <div>
              <p className="text-sm font-medium text-gray-900">
                {totalItems} requested item entries
              </p>
              <p className="text-xs text-gray-500">
                Across all selected suppliers
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Supplier review cards */}
      <div className="space-y-4">
        {suppliers.map((supplier) => (
          <div
            key={supplier.eventSupplierId}
            className="rounded-lg border border-gray-200 bg-white"
          >
            {/* Supplier header */}
            <div className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-medium text-gray-900">
                    {supplier.supplierName}
                  </h3>

                  <div className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                    <CalendarDays className="h-4 w-4" />
                    <span>
                      Response deadline: {formatDeadline(supplier.deadline)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Instructions */}
              <div className="mt-4 border-t border-gray-100 pt-3">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <FileText className="h-4 w-4" />
                  Instructions
                </div>

                <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">
                  {supplier.instructions.trim() ||
                    "No additional instructions."}
                </p>
              </div>
            </div>

            {/* Item requirements */}
            <div className="border-t border-gray-200 bg-gray-50/50 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
                <Package className="h-4 w-4" />
                Requested items ({supplier.items.length})
              </div>

              {supplier.items.length === 0 ? (
                <div className="mt-3 rounded-md border border-dashed border-gray-300 bg-white p-4 text-center">
                  <p className="text-sm text-gray-500">No items configured.</p>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {supplier.items.map((item) => (
                    <div
                      key={item.itemId}
                      className="rounded-lg border border-gray-200 bg-white p-4"
                    >
                      <div>
                        <h4 className="font-medium text-gray-900">
                          {item.itemName}
                        </h4>
                        <p className="text-xs text-gray-500">
                          Unit: {item.unit}
                        </p>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-xs text-gray-500">
                            Original quoted quantity
                          </p>
                          <p className="mt-1 text-sm font-medium text-gray-900">
                            {item.originalQuotedQuantity} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">
                            Original unit price
                          </p>
                          <p className="mt-1 text-sm font-medium text-gray-900">
                            {formatAmount(
                              item.originalUnitPrice,
                              item.currency,
                            )}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">
                            Requested quantity
                          </p>
                          <p className="mt-1 text-sm font-medium text-gray-900">
                            {item.requestedQuantity} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">
                            Target unit price
                          </p>
                          <p className="mt-1 text-sm font-medium text-gray-900">
                            {item.targetUnitPrice.trim()
                              ? formatAmount(
                                  item.targetUnitPrice,
                                  item.currency,
                                )
                              : "No target price"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to configuration
        </button>

        <div className="flex flex-col items-end gap-2">
          {submitError && <p className="text-sm text-red-600">{submitError}</p>}

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Sending requests..." : "Send Requests"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SharedReview({
  shared,
  onBack,
  onSubmit,
  isSubmitting,
  submitError,
}: {
  shared: SharedReviewData;
  onBack: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  submitError: string | null;
}) {
  const totalSupplierItemEntries = shared.items.reduce(
    (total, item) => total + item.suppliers.length,
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          Review renegotiation request
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Review the shared requirements before proceeding.
        </p>
      </div>

      {/* Summary */}
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-gray-100 p-2">
              <Users className="h-5 w-5 text-gray-600" />
            </div>

            <div>
              <p className="text-sm font-medium text-gray-900">
                {shared.supplierCount} selected suppliers
              </p>
              <p className="text-xs text-gray-500">Shared configuration</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-gray-100 p-2">
              <Package className="h-5 w-5 text-gray-600" />
            </div>

            <div>
              <p className="text-sm font-medium text-gray-900">
                {shared.items.length} unique items
              </p>
              <p className="text-xs text-gray-500">
                {totalSupplierItemEntries} supplier-item entries
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Shared configuration */}
      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="p-4">
          <h3 className="font-medium text-gray-900">All Selected Suppliers</h3>

          <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
            <CalendarDays className="h-4 w-4" />
            <span>Response deadline: {formatDeadline(shared.deadline)}</span>
          </div>

          <div className="mt-4 border-t border-gray-100 pt-3">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <FileText className="h-4 w-4" />
              Instructions
            </div>

            <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">
              {shared.instructions.trim() || "No additional instructions."}
            </p>
          </div>
        </div>

        {/* Items */}
        <div className="border-t border-gray-200 bg-gray-50/50 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
            <Package className="h-4 w-4" />
            Shared item requirements ({shared.items.length})
          </div>

          {shared.items.length === 0 ? (
            <div className="mt-3 rounded-md border border-dashed border-gray-300 bg-white p-4 text-center">
              <p className="text-sm text-gray-500">No items configured.</p>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {shared.items.map((item) => (
                <div
                  key={item.itemId}
                  className="rounded-lg border border-gray-200 bg-white p-4"
                >
                  <div>
                    <h4 className="font-medium text-gray-900">
                      {item.itemName}
                    </h4>
                    <p className="text-xs text-gray-500">Unit: {item.unit}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      Quoted by {item.suppliers.length} of{" "}
                      {shared.supplierCount} selected suppliers
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-gray-500">
                        Requested quantity
                      </p>
                      <p className="mt-1 text-sm font-medium text-gray-900">
                        {item.requestedQuantity} {item.unit}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Target unit price</p>
                      <p className="mt-1 text-sm font-medium text-gray-900">
                        {item.targetUnitPrice.trim()
                          ? item.targetUnitPrice
                          : "No target price"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Optional guidance
                      </p>
                    </div>
                  </div>

                  {/* Original supplier quotations */}
                  <div className="mt-4 border-t border-gray-100 pt-3">
                    <p className="text-xs font-medium text-gray-500">
                      Original supplier quotations
                    </p>

                    <div className="mt-2 space-y-2">
                      {item.suppliers.map((supplier) => (
                        <div
                          key={supplier.eventSupplierId}
                          className="rounded-md bg-gray-50 px-3 py-2 text-xs"
                        >
                          <p className="font-medium text-gray-900">
                            {supplier.supplierName}
                          </p>
                          <p className="mt-1 text-gray-500">
                            Quoted: {supplier.originalQuotedQuantity}{" "}
                            {item.unit} · Price:{" "}
                            {formatAmount(
                              supplier.originalUnitPrice,
                              supplier.currency,
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to configuration
        </button>

        <div className="flex flex-col items-end gap-2">
          {submitError && <p className="text-sm text-red-600">{submitError}</p>}

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Sending requests..." : "Send Requests"}
          </button>
        </div>
      </div>
    </div>
  );
}
