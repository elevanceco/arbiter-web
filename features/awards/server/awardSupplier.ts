import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { createAuditLog } from "@/features/audit/server/createAuditLog";

import type { AwardSupplierInput } from "../validations/award.schema";

type AwardSupplierParams = AwardSupplierInput & {
  organizationId: string;
  awardedById: string;
};

export async function awardSupplier({
  eventId,
  eventSupplierId,
  quotationId,
  decisionRationale,
  organizationId,
  awardedById,
}: AwardSupplierParams) {
  return prisma.$transaction(
    async (tx) => {
      // 1. Verify the event belongs to the buyer's organization.
      const event = await tx.sourcingEvent.findFirst({
        where: {
          id: eventId,
          organizationId,
        },
        select: {
          id: true,
          status: true,
          title: true,
        },
      });

      if (!event) {
        throw new Error("RFQ not found.");
      }

      if (event.status !== "CLOSED") {
        throw new Error("Only closed RFQs can be awarded.");
      }

      // 2. Verify the supplier relationship belongs to this RFQ.
      const eventSupplier = await tx.eventSupplier.findFirst({
        where: {
          id: eventSupplierId,
          eventId: event.id,
        },
        select: {
          id: true,
          supplierId: true,
        },
      });

      if (!eventSupplier) {
        throw new Error("The selected supplier does not belong to this RFQ.");
      }

      // 3. Verify the exact quotation belongs to both the RFQ
      //    and the selected supplier relationship.
      const quotation = await tx.quotation.findFirst({
        where: {
          id: quotationId,
          eventId: event.id,
          eventSupplierId: eventSupplier.id,
          status: "SUBMITTED",
        },
        select: {
          id: true,
          revisionNumber: true,
        },
      });

      if (!quotation) {
        throw new Error(
          "The selected quotation is invalid or has not been submitted.",
        );
      }

      // 4. Atomically claim the CLOSED -> AWARDED transition.
      //    Concurrent award requests cannot both succeed.
      const updatedEvent = await tx.sourcingEvent.updateMany({
        where: {
          id: event.id,
          organizationId,
          status: "CLOSED",
        },
        data: {
          status: "AWARDED",
        },
      });

      if (updatedEvent.count !== 1) {
        throw new Error(
          "This RFQ has already been awarded or its status has changed.",
        );
      }

      // 5. Create the award.
      const award = await tx.award.create({
        data: {
          eventId: event.id,
          eventSupplierId: eventSupplier.id,
          quotationId: quotation.id,
          decisionRationale,
          awardedById,
        },
        select: {
          id: true,
          eventId: true,
          eventSupplierId: true,
          quotationId: true,
          decisionRationale: true,
          awardedAt: true,
        },
      });

      // 6. Record the audit entry in the same transaction.
      await createAuditLog({
        tx,
        eventId: event.id,
        action: "Award Supplier",
        actorType: "BUYER",
        metadata: {
          previousStatus: "CLOSED",
          newStatus: "AWARDED",
          awardId: award.id,
          eventSupplierId: eventSupplier.id,
          quotationId: quotation.id,
          quotationRevisionNumber: quotation.revisionNumber,
          awardedById,
          decisionRationale,
        },
      });

      return award;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}
