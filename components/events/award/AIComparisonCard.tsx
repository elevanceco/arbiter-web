import { LockKeyhole, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AIComparisonCard() {
  return (
    <Card className="border-dashed">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-muted p-2">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="text-base">
              AI-assisted evaluation
            </CardTitle>
          </div>
          <Badge variant="secondary">
            <LockKeyhole className="mr-1 h-3 w-3" />
            Premium feature
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Get help reviewing supplier quotations without handing over the award
          decision.
        </p>

        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-md bg-muted/50 p-3">
            <p className="font-medium">Compare differences</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Summarize pricing and commercial term differences.
            </p>
          </div>
          <div className="rounded-md bg-muted/50 p-3">
            <p className="font-medium">Identify omissions</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Highlight missing prices, details, or requested information.
            </p>
          </div>
          <div className="rounded-md bg-muted/50 p-3">
            <p className="font-medium">Summarize considerations</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Help buyers review lead times, validity, and commercial terms.
            </p>
          </div>
        </div>

        <p className="pt-1 text-xs text-muted-foreground">
          AI will provide advisory summaries only. Buyers remain responsible for
          evaluating quotations and selecting the supplier.
        </p>
      </CardContent>
    </Card>
  );
}
