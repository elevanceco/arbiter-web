import type { SourcingEventWithDetails } from "../queries/event-details-query";

export function toEventPageData(event: SourcingEventWithDetails) {
  return {
    ...event,

    lots: event.lots.map((lot) => ({
      ...lot,
      items: lot.items.map((item) => ({
        ...item,
        quantity: item.quantity.toString(),
        referencePrice: item.referencePrice?.toString() ?? null,
      })),
    })),

    eventSuppliers: event.eventSuppliers.map((eventSupplier) => ({
      ...eventSupplier,

      supplier: eventSupplier.supplier
        ? {
            ...eventSupplier.supplier,
            name: eventSupplier.supplier.legalName,
            email: eventSupplier.supplier.contactEmail,
            phone: eventSupplier.supplier.contactPhone,
          }
        : null,
    })),

    award: event.award
      ? {
          ...event.award,
          quotation: {
            ...event.award.quotation,
            totalAmount: event.award.quotation.totalAmount.toString(),
          },
          eventSupplier: {
            ...event.award.eventSupplier,
            supplier: event.award.eventSupplier.supplier
              ? {
                  ...event.award.eventSupplier.supplier,
                  name: event.award.eventSupplier.supplier.legalName,
                  email: event.award.eventSupplier.supplier.contactEmail,
                  phone: event.award.eventSupplier.supplier.contactPhone,
                }
              : null,
          },
        }
      : null,
  };
}

export type EventPageData = ReturnType<typeof toEventPageData>;
