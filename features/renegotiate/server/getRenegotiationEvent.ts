import "server-only";

import { prisma } from "@/lib/db/prisma";
import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";

export async function getRenegotiationEvent(eventId: string) {
  const context = await resolveOrganizationContext();

  if (context.state !== "RESOLVED") {
    return {
      state: context.state,
    };
  }

  const event = await prisma.sourcingEvent.findFirst({
    where: {
      id: eventId,
      organizationId: context.organization.id,
      status: "ROUND_CLOSED",
    },
    select: {
      id: true,
      title: true,
      description: true,
      referenceCode: true,
      status: true,
      currency: true,
      timezone: true,
      startsAt: true,
      endsAt: true,
      closedAt: true,

      lots: {
        orderBy: {
          order: "asc",
        },
        select: {
          id: true,
          name: true,
          description: true,
          order: true,
          items: {
            orderBy: {
              order: "asc",
            },
            select: {
              id: true,
              name: true,
              description: true,
              quantity: true,
              unit: true,
              specification: true,
              order: true,
            },
          },
        },
      },

      quotations: {
        orderBy: [
          {
            eventSupplierId: "asc",
          },
          {
            revisionNumber: "desc",
          },
        ],
        select: {
          id: true,
          eventId: true,
          eventSupplierId: true,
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

          eventSupplier: {
            select: {
              id: true,
              supplierId: true,
              supplier: {
                select: {
                  id: true,
                  legalName: true,
                },
              },
              invitation: {
                select: {
                  companyName: true,
                },
              },
            },
          },

          lines: {
            orderBy: {
              itemId: "asc",
            },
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
              item: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!event) {
    return {
      state: "NOT_FOUND" as const,
    };
  }

  const grouped = new Map<
    string,
    {
      eventSupplierId: string;
      supplierId: string | null;
      supplierName: string;
      latest: (typeof event.quotations)[number];
      revisions: (typeof event.quotations)[number][];
    }
  >();

  for (const quotation of event.quotations) {
    const key = quotation.eventSupplierId;
    const existing = grouped.get(key);

    if (existing) {
      existing.revisions.push(quotation);
      continue;
    }

    grouped.set(key, {
      eventSupplierId: key,
      supplierId: quotation.eventSupplier.supplierId,
      supplierName:
        quotation.eventSupplier.supplier?.legalName ??
        quotation.eventSupplier.invitation?.companyName ??
        "Supplier",
      latest: quotation,
      revisions: [quotation],
    });
  }

  const suppliers = Array.from(grouped.values()).map((supplier) => ({
    eventSupplierId: supplier.eventSupplierId,
    supplierId: supplier.supplierId,
    supplierName: supplier.supplierName,

    latest: {
      id: supplier.latest.id,
      revisionNumber: supplier.latest.revisionNumber,
      status: supplier.latest.status,
      currency: supplier.latest.currency,
      totalAmount: supplier.latest.totalAmount.toString(),
      leadTimeDays: supplier.latest.leadTimeDays,
      validUntil: supplier.latest.validUntil,
      deliveryTerms: supplier.latest.deliveryTerms,
      paymentTerms: supplier.latest.paymentTerms,
      notes: supplier.latest.notes,
      submittedAt: supplier.latest.submittedAt,

      lines: supplier.latest.lines.map((line) => ({
        id: line.id,
        itemId: line.itemId,
        itemName: line.item.name,
        unit: line.unit,
        requestedQuantity: line.requestedQuantity.toString(),
        quotedQuantity: line.quotedQuantity.toString(),
        unitPrice: line.unitPrice.toString(),
        lineTotal: line.lineTotal.toString(),
        leadTimeDays: line.leadTimeDays,
        notes: line.notes,
      })),
    },

    revisions: supplier.revisions.map((quotation) => ({
      id: quotation.id,
      revisionNumber: quotation.revisionNumber,
      status: quotation.status,
      currency: quotation.currency,
      totalAmount: quotation.totalAmount.toString(),
      submittedAt: quotation.submittedAt,
    })),
  }));

  return {
    state: "RESOLVED" as const,
    event: {
      id: event.id,
      title: event.title,
      description: event.description,
      referenceCode: event.referenceCode,
      status: event.status,
      currency: event.currency,
      timezone: event.timezone,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      closedAt: event.closedAt,
      lots: event.lots.map((lot) => ({
        id: lot.id,
        name: lot.name,
        description: lot.description,
        order: lot.order,
        items: lot.items.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          quantity: item.quantity.toString(),
          unit: item.unit,
          specification: item.specification,
          order: item.order,
        })),
      })),
      suppliers,
    },
  };
}

export type RenegotiationEventData = NonNullable<
  Awaited<ReturnType<typeof getRenegotiationEvent>> extends infer Result
    ? Result extends { state: "RESOLVED"; event: infer Event }
      ? Event
      : never
    : never
>;
