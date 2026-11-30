"use client";

import { ArrowLeft, CalendarDays, FileText, Users } from "lucide-react";

export type RenegotiationReviewSupplier = {
  eventSupplierId: string;
  supplierName: string;
  deadline: string;
  instructions: string;
};

type Props = {
  suppliers: RenegotiationReviewSupplier[];
  onBack: () => void;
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

export function RenegotiationReview({ suppliers, onBack }: Props) {
  const configuredCount = suppliers.filter(
    (supplier) => supplier.deadline.trim().length > 0,
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          Review renegotiation request
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Review the suppliers and response requirements before proceeding.
        </p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4">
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
      </div>

      <div className="space-y-3">
        {suppliers.map((supplier) => (
          <div
            key={supplier.eventSupplierId}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >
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

            <div className="mt-4 border-t border-gray-100 pt-3">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <FileText className="h-4 w-4" />
                Instructions
              </div>

              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">
                {supplier.instructions.trim() || "No additional instructions."}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-start">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to configuration
        </button>
      </div>
    </div>
  );
}
