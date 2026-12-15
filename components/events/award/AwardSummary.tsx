import { FileCheck2, Mail, Users } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

import type { AwardSupplier } from "./AwardWorkspace";

type AwardSummaryProps = {
  eventSuppliers: AwardSupplier[];
};

export function AwardSummary({ eventSuppliers }: AwardSummaryProps) {
  const invitedCount = eventSuppliers.length;
  const submittedCount = eventSuppliers.filter(
    (supplier) => supplier.quotations.length > 0,
  ).length;
  const noResponseCount = invitedCount - submittedCount;

  const metrics = [
    {
      label: "Suppliers invited",
      value: invitedCount,
      icon: Users,
      description: "Suppliers included in this RFQ",
    },
    {
      label: "Quotations received",
      value: submittedCount,
      icon: FileCheck2,
      description: "Suppliers with at least one submission",
    },
    {
      label: "No quotation",
      value: noResponseCount,
      icon: Mail,
      description: "Suppliers without a submission",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {metrics.map((metric) => {
        const Icon = metric.icon;

        return (
          <Card key={metric.label}>
            <CardContent className="flex items-start justify-between gap-3 p-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{metric.label}</p>
                <p className="text-2xl font-semibold tabular-nums">
                  {metric.value}
                </p>
                <p className="text-xs text-muted-foreground">
                  {metric.description}
                </p>
              </div>
              <div className="rounded-md bg-muted p-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
