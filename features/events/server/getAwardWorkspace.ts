import "server-only";

import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";
import { prisma } from "@/lib/db/prisma";

export async function getAwardWorkspace(eventId: string) {
  const context = await resolveOrganizationContext();
  if (
    context.state === "UNAUTHENTICATED" ||
    context.state === "UNVERIFIED" ||
    context.state === "ONBOARDING_REQUIRED"
  ) {
    return null;
  }

  if (!context.user || !context.organization || !context.membership) {
    return null;
  }

  console.log("evnetId", eventId);

  const event = await prisma.sourcingEvent.findFirst({
    where: {
      id: eventId,
      organizationId: context.organization.id,
    },
    select: {
      id: true,
      title: true,
      description: true,
      referenceCode: true,
      status: true,
      roundNumber: true,
      currency: true,
      timezone: true,
      startsAt: true,
      endsAt: true,
      closedAt: true,

      lots: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          order: true,

          items: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              name: true,
              description: true,
              quantity: true,
              unit: true,
              specification: true,
            },
          },
        },
      },

      eventSuppliers: {
        orderBy: {
          supplier: {
            legalName: "asc",
          },
        },
        select: {
          id: true,
          status: true,

          supplier: {
            select: {
              id: true,
              legalName: true,
              countryCode: true,
              website: true,
              contactName: true,
              contactEmail: true,
            },
          },

          quotations: {
            where: {
              status: "SUBMITTED",
            },
            orderBy: {
              revisionNumber: "desc",
            },
            select: {
              id: true,
              revisionNumber: true,
              status: true,
              currency: true,
              totalAmount: true,
              leadTimeDays: true,
              validUntil: true,
              deliveryTerms: true,
              paymentTerms: true,
              notes: true,
              submittedAt: true,

              lines: {
                select: {
                  id: true,
                  itemId: true,
                  unit: true,
                  requestedQuantity: true,
                  quotedQuantity: true,
                  unitPrice: true,
                  lineTotal: true,
                  leadTimeDays: true,
                  notes: true,
                },
              },
            },
          },
        },
      },
    },
  });

  console.log("getAwardWorkspace event", event);

  if (!event) {
    return null;
  }

  // Only allow the award workspace after the RFQ has been closed.
  if (!["CLOSED", "AWARDED"].includes(event.status)) {
    return null;
  }

  // Convert Prisma Decimal values before passing data to client components.
  return {
    ...event,

    lots: event.lots.map((lot) => ({
      ...lot,
      items: lot.items.map((item) => ({
        ...item,
        quantity: item.quantity.toString(),
      })),
    })),

    eventSuppliers: event.eventSuppliers.map((eventSupplier) => ({
      ...eventSupplier,

      quotations: eventSupplier.quotations.map((quotation) => ({
        ...quotation,
        totalAmount: quotation.totalAmount.toString(),

        lines: quotation.lines.map((line) => ({
          ...line,
          requestedQuantity: line.requestedQuantity.toString(),
          quotedQuantity: line.quotedQuantity.toString(),
          unitPrice: line.unitPrice.toString(),
          lineTotal: line.lineTotal.toString(),
        })),
      })),
    })),
  };
}
