import { Trophy } from "lucide-react";

type SupplierWelcomeProps = {
  contactName?: string | null;
  companyName?: string | null;
  isRenegotiation?: boolean;
  isAwarded?: boolean;
  isAwardWinner?: boolean;
};

export default function SupplierWelcome({
  contactName,
  companyName,
  isRenegotiation = false,
  isAwarded = false,
  isAwardWinner = false,
}: SupplierWelcomeProps) {
  const content = isAwardWinner
    ? {
        title: "Congratulations! You've been selected.",
        description:
          "Your quotation has been selected for this RFQ. Thank you for putting forward your offer. The buyer has chosen your company for this sourcing request.",
      }
    : isAwarded
      ? {
          title: "The award decision is complete",
          description:
            "The buyer has completed the award process for this RFQ. You can review your submitted quotation and its details below.",
        }
      : isRenegotiation
        ? {
            title: "A revised quotation has been requested",
            description:
              "The buyer has reviewed your previous quotation and would like you to reconsider some of your commercial terms. Please review the requested changes and submit your revised quotation.",
          }
        : {
            title: "You've been invited to participate",
            description:
              "Review the requested items and specifications below, then prepare your quotation. We've made the process straightforward so you can focus on your offer.",
          };

  return (
    <section
      className={`overflow-hidden rounded-2xl border shadow-sm ${
        isAwardWinner
          ? "border-emerald-200 dark:border-emerald-900"
          : "bg-background"
      }`}
    >
      <div
        className={`px-6 py-6 sm:px-8 ${
          isAwardWinner
            ? "bg-emerald-600 text-white"
            : "bg-primary text-primary-foreground"
        }`}
      >
        <p className="text-xs font-medium uppercase tracking-wider opacity-80">
          Supplier workspace
        </p>

        <h2 className="mt-2 text-2xl font-semibold tracking-tight">
          Welcome{contactName ? `, ${contactName}` : ""}!
        </h2>

        {companyName && (
          <p className="mt-1 text-sm opacity-80">{companyName}</p>
        )}
      </div>

      <div className="p-6 sm:p-8">
        {isAwardWinner && (
          <div className="mb-4 flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <Trophy className="size-5" />
            <span className="text-sm font-semibold">Successful award</span>
          </div>
        )}

        <p className="font-semibold">{content.title}</p>

        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {content.description}
        </p>
      </div>
    </section>
  );
}
