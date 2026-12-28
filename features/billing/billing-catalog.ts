import "server-only";

export const BILLING_PRODUCTS = {
  RFQ_SINGLE: {
    code: "RFQ_SINGLE",
    name: "Single RFQ",
    description: "Launch one sourcing event.",
    amount: 49000,
    currency: "IDR",
    type: "RFQ_CREDIT",
  },

  MONTHLY: {
    code: "MONTHLY",
    name: "Monthly Plan",
    description: "Access the monthly Arbiter plan.",
    amount: 249000,
    currency: "IDR",
    type: "SUBSCRIPTION",
  },
} as const;

export type BillingProductCode = keyof typeof BILLING_PRODUCTS;

export type BillingProduct = (typeof BILLING_PRODUCTS)[BillingProductCode];

export function getBillingProduct(productCode: string): BillingProduct | null {
  if (!Object.hasOwn(BILLING_PRODUCTS, productCode)) {
    return null;
  }

  return BILLING_PRODUCTS[productCode as BillingProductCode];
}
