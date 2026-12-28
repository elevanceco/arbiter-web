import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { createAuditLog } from "@/features/audit/server/createAuditLog";
import { sendEmail } from "@/lib/email/sendEmail";

import { buildAwardEmail } from "../emails/buildAwardEmail";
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
  // 1. Perform the award operation atomically.
  const result = await prisma.$transaction(
    async (tx) => {
      // Verify the event belongs to the buyer's organization.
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

      // Verify the supplier relationship belongs to this RFQ.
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

      // Verify the exact quotation belongs to both the RFQ
      // and the selected supplier relationship.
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

      // Collect all suppliers who actually submitted quotations.
      // These suppliers will receive award outcome notifications.
      const submittedQuotations = await tx.quotation.findMany({
        where: {
          eventId: event.id,
          status: "SUBMITTED",
        },
        select: {
          eventSupplierId: true,
        },
        distinct: ["eventSupplierId"],
      });

      const submittedSupplierIds = submittedQuotations.map(
        (item) => item.eventSupplierId,
      );

      const participatingSuppliers = await tx.eventSupplier.findMany({
        where: {
          eventId: event.id,
          id: {
            in: submittedSupplierIds,
          },
        },
        select: {
          id: true,
          supplier: {
            select: {
              legalName: true,
              contactName: true,
              contactEmail: true,
            },
          },
        },
      });

      // Atomically claim the CLOSED -> AWARDED transition.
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

      // Create the award.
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

      // Record the audit entry in the same transaction.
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

      return {
        award,
        eventTitle: event.title,
        winnerEventSupplierId: eventSupplier.id,
        participatingSuppliers,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );

  console.log("transaction result: " + result);

  // 2. Send award outcome emails AFTER the transaction commits.
  // A notification failure must never roll back or invalidate an award.
  const emailResults = await Promise.allSettled(
    result.participatingSuppliers.map(async (participant) => {
      const isWinner = participant.id === result.winnerEventSupplierId;

      const supplierName =
        participant.supplier.legalName ||
        participant.supplier.contactName ||
        "Supplier";
      const supplierEmail = participant.supplier.contactEmail || "";

      if (!supplierEmail) {
        throw new Error(`Missing email address for supplier: ${supplierName}`);
      }

      const emailContent = buildAwardEmail({
        supplierName,
        eventTitle: result.eventTitle,
        outcome: isWinner ? "AWARDED" : "NOT_AWARDED",
      });

      await sendEmail({
        to: supplierEmail,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
      });

      return {
        supplierEmail,
        outcome: isWinner ? "AWARDED" : "NOT_AWARDED",
      };
    }),
  );

  // 3. Log individual notification failures.
  emailResults.forEach((emailResult, index) => {
    if (emailResult.status === "rejected") {
      console.error("Failed to send RFQ award notification:", {
        eventId,
        supplierId: result.participatingSuppliers[index].id,
        error: emailResult.reason,
      });
    }
  });

  // 4. Return the award regardless of email delivery results.
  return result.award;
}
