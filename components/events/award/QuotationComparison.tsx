"use client";

import { Fragment } from "react";
import { Check, FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type {
  AwardQuotation,
  AwardSupplier,
  AwardWorkspaceData,
} from "./AwardWorkspace";
import React from "react";

type Lot = AwardWorkspaceData["lots"][number];

type QuotationComparisonProps = {
  lots: Lot[];
  eventSuppliers: AwardSupplier[];
  selectedEventSupplierId: string;
  selectedQuotationId: string;
  onSelectQuotation: (eventSupplierId: string, quotationId: string) => void;
};

function formatMoney(value: string, currency: string) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return value;

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function latestQuotation(supplier: AwardSupplier): AwardQuotation | undefined {
  return supplier.quotations[0];
}

export function QuotationComparison({
  lots,
  eventSuppliers,
  selectedEventSupplierId,
  selectedQuotationId,
  onSelectQuotation,
}: QuotationComparisonProps) {
  const suppliersWithQuotes = eventSuppliers.filter(
    (supplier) => supplier.quotations.length > 0,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Quotation comparison</CardTitle>
            <p className="text-sm text-muted-foreground">
              Compare the latest submitted revision for each supplier, item by
              item.
            </p>
          </div>
          <Badge variant="outline">
            {suppliersWithQuotes.length} quotations
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {suppliersWithQuotes.length === 0 ? (
          <div className="rounded-md border border-dashed p-8 text-center">
            <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-medium">No quotations received</p>
            <p className="mt-1 text-sm text-muted-foreground">
              There are no supplier quotations to compare for this RFQ.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-55">RFQ item</TableHead>
                  {suppliersWithQuotes.map((supplier) => {
                    const quotation = latestQuotation(supplier);
                    const isSelected =
                      supplier.id === selectedEventSupplierId &&
                      quotation?.id === selectedQuotationId;

                    return (
                      <TableHead
                        key={supplier.id}
                        className="min-w-45 align-top"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (quotation) {
                              onSelectQuotation(supplier.id, quotation.id);
                            }
                          }}
                          className="w-full text-left"
                        >
                          <span className="flex items-center gap-2 font-medium text-foreground">
                            {supplier.supplier.legalName}
                            {isSelected ? (
                              <Check className="h-4 w-4 text-primary" />
                            ) : null}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Revision {quotation?.revisionNumber}
                          </span>
                        </button>
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>

              <TableBody>
                {lots.map((lot) => (
                  <Fragment key={lot.id}>
                    <TableRow className="bg-muted/40">
                      <TableCell
                        colSpan={suppliersWithQuotes.length + 1}
                        className="font-semibold"
                      >
                        {lot.name}
                      </TableCell>
                    </TableRow>

                    {lot.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium">{item.name}</div>
                          <div className="text-xs text-muted-foreground">
                            Requested: {item.quantity} {item.unit}
                          </div>
                        </TableCell>

                        {suppliersWithQuotes.map((supplier) => {
                          const quotation = latestQuotation(supplier);
                          const line = quotation?.lines.find(
                            (entry) => entry.itemId === item.id,
                          );

                          return (
                            <TableCell key={`${supplier.id}-${item.id}`}>
                              {line ? (
                                <div className="space-y-1">
                                  <div className="font-medium tabular-nums">
                                    {formatMoney(
                                      line.lineTotal,
                                      quotation?.currency || "USD",
                                    )}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {formatMoney(
                                      line.unitPrice,
                                      quotation?.currency || "USD",
                                    )}{" "}
                                    / {line.unit}
                                  </div>
                                  {line.quotedQuantity !==
                                  line.requestedQuantity ? (
                                    <div className="text-xs text-amber-700">
                                      Quoted qty: {line.quotedQuantity}
                                    </div>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-sm text-muted-foreground">
                                  Not quoted
                                </span>
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </Fragment>
                ))}

                <TableRow className="border-t-2">
                  <TableCell className="font-semibold">
                    Quotation total
                  </TableCell>
                  {suppliersWithQuotes.map((supplier) => {
                    const quotation = latestQuotation(supplier);

                    return (
                      <TableCell
                        key={`${supplier.id}-total`}
                        className="font-semibold tabular-nums"
                      >
                        {quotation
                          ? formatMoney(
                              quotation.totalAmount,
                              quotation.currency,
                            )
                          : "—"}
                      </TableCell>
                    );
                  })}
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}

        <p className="mt-3 text-xs text-muted-foreground">
          Prices are shown for comparison only. The buyer makes the award
          decision; the lowest quotation is not automatically selected.
        </p>
      </CardContent>
    </Card>
  );
}
