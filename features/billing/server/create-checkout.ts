import "server-only";

import { randomUUID } from "crypto";

import { prisma } from "@/lib/db/prisma";
import { snap } from "@/features/billing/server/providers/midtrans";

import {
  PaymentStatus,
  OrganizationRole,
  OrganizationType,
} from "@/lib/generated/prisma/client";

import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";
import { BillingProductCode, getBillingProduct } from "../billing-catalog";

type CreateCheckoutInput = {
  productCode: BillingProductCode;
};

export async function createCheckout({ productCode }: CreateCheckoutInput) {
  // 1. Resolve the authenticated buyer and organization.
  const context = await resolveOrganizationContext();

  if (context.state !== "RESOLVED") {
    return {
      success: false as const,
      error: "You must be signed in and belong to an organization.",
    };
  }

  const { user, organization, membership } = context;

  // 2. Only buyer organizations can purchase.
  if (organization.type !== OrganizationType.BUYER) {
    return {
      success: false as const,
      error: "Only buyer organizations can purchase billing products.",
    };
  }

  // 3. Only organization owners and admins can manage billing.
  const canManageBilling =
    membership.role === OrganizationRole.OWNER ||
    membership.role === OrganizationRole.ADMIN;

  if (!canManageBilling) {
    return {
      success: false as const,
      error: "You do not have permission to manage billing.",
    };
  }

  // 4. Resolve the product and price from the server-side catalog.
  const product = getBillingProduct(productCode);

  if (!product) {
    return {
      success: false as const,
      error: "Invalid billing product.",
    };
  }

  // 5. Create a unique order ID.
  const orderId = `ARB-${randomUUID()}`;

  // 6. Create a pending payment record before contacting Midtrans.
  const payment = await prisma.paymentTransaction.create({
    data: {
      organizationId: organization.id,
      userId: user.id,
      orderId,
      productCode: product.code,
      amount: product.amount,
      currency: product.currency,
      status: PaymentStatus.PENDING,
      provider: "MIDTRANS",
    },
  });

  try {
    // 7. Create the Midtrans Snap transaction.
    const transaction = await snap.createTransaction({
      transaction_details: {
        order_id: orderId,
        gross_amount: product.amount,
      },
    });

    // 8. Save the checkout details.
    await prisma.paymentTransaction.update({
      where: {
        id: payment.id,
      },
      data: {
        snapToken: transaction.token,
        redirectUrl: transaction.redirect_url,
      },
    });

    return {
      success: true as const,
      redirectUrl: transaction.redirect_url,
    };
  } catch {
    // 9. Mark the payment as failed if checkout creation fails.
    await prisma.paymentTransaction.update({
      where: {
        id: payment.id,
      },
      data: {
        status: PaymentStatus.FAILED,
        failureReason: "Checkout creation failed.",
      },
    });

    return {
      success: false as const,
      error: "Unable to create checkout. Please try again.",
    };
  }
}
