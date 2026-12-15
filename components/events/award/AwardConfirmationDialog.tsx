"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { AwardQuotation } from "./AwardWorkspace";

type AwardConfirmationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierName: string;
  quotation: AwardQuotation | undefined;
  currency: string;
  isSubmitting: boolean;
  onConfirm: (decisionRationale: string) => Promise<void>;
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

export function AwardConfirmationDialog({
  open,
  onOpenChange,
  supplierName,
  quotation,
  currency,
  isSubmitting,
  onConfirm,
}: AwardConfirmationDialogProps) {
  const [decisionRationale, setDecisionRationale] = useState("");

  useEffect(() => {
    if (!open) setDecisionRationale("");
  }, [open]);

  const canConfirm =
    decisionRationale.trim().length > 0 && Boolean(quotation) && !isSubmitting;

  async function handleConfirm() {
    if (!canConfirm) return;
    await onConfirm(decisionRationale.trim());
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Confirm RFQ award</DialogTitle>
          <DialogDescription>
            Review the selected supplier and quotation revision before recording
            the award.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-md border p-4">
            <p className="text-xs text-muted-foreground">Awarded supplier</p>
            <p className="mt-1 font-medium">{supplierName || "—"}</p>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Quotation revision</p>
                <p className="mt-1 text-sm font-medium">
                  {quotation ? `Revision ${quotation.revisionNumber}` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Quotation total</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {quotation
                    ? formatMoney(quotation.totalAmount, quotation.currency)
                    : formatMoney("0", currency)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="award-decision-rationale">
                Decision rationale <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs text-muted-foreground">Required</span>
            </div>

            <Textarea
              id="award-decision-rationale"
              value={decisionRationale}
              onChange={(event) => setDecisionRationale(event.target.value)}
              placeholder="Explain why this supplier and quotation were selected..."
              rows={4}
              maxLength={3000}
              disabled={isSubmitting}
            />
            <p className="text-xs text-muted-foreground">
              This is an internal procurement record and will not be shown to other
              suppliers.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!canConfirm}
          >
            {isSubmitting ? "Recording award..." : "Confirm award"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
