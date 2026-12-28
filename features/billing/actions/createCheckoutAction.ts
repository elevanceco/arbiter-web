"use server";

import { z } from "zod";

import { createCheckout } from "@/features/billing/server/create-checkout";
import { BILLING_PRODUCTS } from "@/features/billing/billing-catalog";

const createCheckoutSchema = z
  .object({
    productCode: z.enum(
      Object.keys(BILLING_PRODUCTS) as [
        keyof typeof BILLING_PRODUCTS,
        ...(keyof typeof BILLING_PRODUCTS)[],
      ],
    ),
  })
  .strict();

export async function createCheckoutAction(input: unknown) {
  const parsed = createCheckoutSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false as const,
      error: "Invalid checkout request.",
    };
  }

  try {
    return await createCheckout(parsed.data);
  } catch {
    return {
      success: false as const,
      error: "Unable to create checkout. Please try again.",
    };
  }
}
