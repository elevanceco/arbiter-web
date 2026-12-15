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

    award: {
      include: {
        eventSupplier: {
          include: {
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
        quotation: true,
        awardedBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    },
  },
} satisfies Prisma.SourcingEventDefaultArgs;

export type SourcingEventWithDetails = Prisma.SourcingEventGetPayload<
  typeof eventDetailsQuery
>;
