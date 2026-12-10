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
  };
}

export type EventPageData = ReturnType<typeof toEventPageData>;
