"use client";

import { ArrowRight, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { AwardSupplier } from "./AwardWorkspace";

type AwardSelectionProps = {
  eventSuppliers: AwardSupplier[];
  selectedEventSupplierId: string;
  selectedQuotationId: string;
  onSupplierChange: (eventSupplierId: string | null) => void;
  onQuotationChange: (quotationId: string | null) => void;
  onContinue: () => void;
  canAward: boolean;
};

export function AwardSelection({
  eventSuppliers,
  selectedEventSupplierId,
  selectedQuotationId,
  onSupplierChange,
  onQuotationChange,
  onContinue,
  canAward,
}: AwardSelectionProps) {
  const selectedSupplier = eventSuppliers.find(
    (supplier) => supplier.id === selectedEventSupplierId,
  );

  const selectedQuotation = selectedSupplier?.quotations.find(
    (quotation) => quotation.id === selectedQuotationId,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-lg">Award selection</CardTitle>
        </div>
        <CardDescription>
          Select one supplier and the exact quotation revision to award for this
          entire RFQ.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {eventSuppliers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            There are no submitted quotations to award.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Selected supplier</label>
              <Select
                value={selectedEventSupplierId}
                onValueChange={onSupplierChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a supplier">
                    {selectedSupplier?.supplier.legalName ??
                      "Choose a supplier"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {eventSuppliers.map((supplier) => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.supplier.legalName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedSupplier ? (
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Quotation revision
                </label>
                <Select
                  value={selectedQuotationId}
                  onValueChange={onQuotationChange}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a revision">
                      {selectedQuotation
                        ? `Revision ${selectedQuotation.revisionNumber} · ${new Intl.NumberFormat(
                            undefined,
                            {
                              style: "currency",
                              currency: selectedQuotation.currency,
                              maximumFractionDigits: 2,
                            },
                          ).format(Number(selectedQuotation.totalAmount))}`
                        : "Choose a revision"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {selectedSupplier.quotations.map((quotation) => (
                      <SelectItem key={quotation.id} value={quotation.id}>
                        Revision {quotation.revisionNumber} ·{" "}
                        {new Intl.NumberFormat(undefined, {
                          style: "currency",
                          currency: quotation.currency,
                          maximumFractionDigits: 2,
                        }).format(Number(quotation.totalAmount))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {selectedQuotation ? (
              <div className="rounded-md border bg-muted/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">
                    Selected quotation
                  </span>
                  <Badge variant="outline">
                    Revision {selectedQuotation.revisionNumber}
                  </Badge>
                </div>
                <p className="mt-2 text-lg font-semibold tabular-nums">
                  {new Intl.NumberFormat(undefined, {
                    style: "currency",
                    currency: selectedQuotation.currency,
                    maximumFractionDigits: 2,
                  }).format(Number(selectedQuotation.totalAmount))}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  This exact submitted revision will be recorded in the award.
                </p>
              </div>
            ) : null}

            <Button
              className="w-full"
              onClick={onContinue}
              disabled={!canAward}
            >
              Continue to confirmation
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
