import { z } from "zod";

export const awardSupplierSchema = z.object({
  eventId: z.string().min(1),
  eventSupplierId: z.string().min(1),
  quotationId: z.string().min(1),
  decisionRationale: z
    .string()
    .trim()
    .min(1, "Please provide an award justification.")
    .max(5000, "Justification must be 5,000 characters or fewer."),
});

export type AwardSupplierInput = z.infer<typeof awardSupplierSchema>;
