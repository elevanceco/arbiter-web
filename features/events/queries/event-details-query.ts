import { Prisma } from "@/lib/generated/prisma/client";

export const eventDetailsQuery = {
  include: {
    lots: {
      orderBy: { order: "asc" },
      include: {
        items: {
          orderBy: { order: "asc" },
        },
      },
    },
    eventSuppliers: {
      orderBy: { createdAt: "desc" },
      include: {
        invitation: {
          // Never send tokenHash to the browser.
          select: {
            id: true,
            companyName: true,
            contactName: true,
            email: true,
            status: true,
            expiresAt: true,
            revokedAt: true,
            firstAccessedAt: true,
            lastAccessedAt: true,
            lastEmailSentAt: true,
          },
        },
        supplier: {
          select: {
            id: true,
            legalName: true,
            contactEmail: true,
            contactPhone: true,
            contactName: true,
          },
        },
      },
    },
  },
} satisfies Prisma.SourcingEventDefaultArgs;

export type SourcingEventWithDetails = Prisma.SourcingEventGetPayload<
  typeof eventDetailsQuery
>;
