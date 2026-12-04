"use client";

import { CalendarDays, MessageSquareText, Package } from "lucide-react";

export type SupplierRenegotiationItemConfig = {
  itemId: string;
  requestedQuantity: string;
  targetUnitPrice: string;
};

export type SupplierRenegotiationConfig = {
  deadline: string;
  instructions: string;
  items: SupplierRenegotiationItemConfig[];
};

export type RenegotiationItemReference = {
  itemId: string;
  itemName: string;
  unit: string;
  originalRequestedQuantity: string;
  originalQuotedQuantity: string;
  originalUnitPrice: string;
  currency: string;
};

type Props = {
  eventSupplierId: string;
  supplierName: string;
  value: SupplierRenegotiationConfig;
  items: RenegotiationItemReference[];
  onChange: (value: SupplierRenegotiationConfig) => void;
};

export function RenegotiationSupplierForm({
  eventSupplierId,
  supplierName,
  value,
  items,
  onChange,
}: Props) {
  function updateItem(
    itemId: string,
    field: "requestedQuantity" | "targetUnitPrice",
    fieldValue: string,
  ) {
    onChange({
      ...value,
      items: value.items.map((item) =>
        item.itemId === itemId ? { ...item, [field]: fieldValue } : item,
      ),
    });
  }

  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="mb-5">
        <h3 className="font-semibold">{supplierName}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure the requested quotation changes for this supplier.
        </p>
      </div>

      <div className="space-y-6">
        {/* Response deadline */}
        <div className="space-y-2">
          <label
            htmlFor={`deadline-${eventSupplierId}`}
            className="flex items-center gap-2 text-sm font-medium"
          >
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            Response deadline
            <span className="text-destructive">*</span>
          </label>

          <input
            id={`deadline-${eventSupplierId}`}
            type="date"
            required
            value={value.deadline}
            onChange={(event) =>
              onChange({
                ...value,
                deadline: event.target.value,
              })
            }
            className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:max-w-xs"
          />

          <p className="text-xs text-muted-foreground">
            The supplier must submit their revised quotation by this date.
          </p>
        </div>

        {/* Item-level requirements */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Package className="h-4 w-4 text-muted-foreground" />
              Item requirements
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Set the requested quantity and optional target price for each
              item.
            </p>
          </div>

          {items.map((item) => {
            const config = value.items.find(
              (entry) => entry.itemId === item.itemId,
            );

            if (!config) return null;

            return (
              <div
                key={item.itemId}
                className="rounded-lg border bg-background p-4"
              >
                <div className="mb-4">
                  <h4 className="text-sm font-semibold">{item.itemName}</h4>

                  <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                    <p>
                      RFQ quantity:{" "}
                      <span className="font-medium text-foreground">
                        {item.originalRequestedQuantity} {item.unit}
                      </span>
                    </p>
                    <p>
                      Quoted quantity:{" "}
                      <span className="font-medium text-foreground">
                        {item.originalQuotedQuantity} {item.unit}
                      </span>
                    </p>
                    <p>
                      Original unit price:{" "}
                      <span className="font-medium text-foreground">
                        {item.currency} {item.originalUnitPrice}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      htmlFor={`quantity-${eventSupplierId}-${item.itemId}`}
                      className="text-sm font-medium"
                    >
                      Requested quantity
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        (Optional)
                      </span>
                    </label>

                    <div className="flex">
                      <input
                        id={`quantity-${eventSupplierId}-${item.itemId}`}
                        type="number"
                        min="0.0001"
                        step="any"
                        required
                        value={config.requestedQuantity}
                        onChange={(event) =>
                          updateItem(
                            item.itemId,
                            "requestedQuantity",
                            event.target.value,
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
                      htmlFor={`target-price-${eventSupplierId}-${item.itemId}`}
                      className="text-sm font-medium"
                    >
                      Target unit price
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        (Optional)
                      </span>
                    </label>

                    <div className="flex">
                      <span className="inline-flex items-center rounded-l-lg border border-r-0 bg-muted px-3 text-sm text-muted-foreground">
                        {item.currency}
                      </span>
                      <input
                        id={`target-price-${eventSupplierId}-${item.itemId}`}
                        type="number"
                        min="0"
                        step="any"
                        value={config.targetUnitPrice}
                        onChange={(event) =>
                          updateItem(
                            item.itemId,
                            "targetUnitPrice",
                            event.target.value,
                          )
                        }
                        placeholder="No target"
                        className="min-w-0 flex-1 rounded-r-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {items.length === 0 && (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              This supplier has no quoted items to configure.
            </p>
          )}
        </div>

        {/* Instructions */}
        <div className="space-y-2">
          <label
            htmlFor={`instructions-${eventSupplierId}`}
            className="flex items-center gap-2 text-sm font-medium"
          >
            <MessageSquareText className="h-4 w-4 text-muted-foreground" />
            Instructions
            <span className="text-xs font-normal text-muted-foreground">
              (Optional)
            </span>
          </label>

          <textarea
            id={`instructions-${eventSupplierId}`}
            rows={4}
            value={value.instructions}
            onChange={(event) =>
              onChange({
                ...value,
                instructions: event.target.value,
              })
            }
            placeholder="Explain what you'd like the supplier to review or revise..."
            className="w-full resize-y rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>
    </div>
  );
}
