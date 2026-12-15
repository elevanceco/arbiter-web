import "server-only";

import { prisma } from "@/lib/db/prisma";

type GetSupplierRenegotiationContextParams = {
  eventSupplierId: string;
  eventStatus: string;
  roundNumber: number;
};

export async function getSupplierRenegotiationContext({
  eventSupplierId,
  eventStatus,
  roundNumber,
}: GetSupplierRenegotiationContextParams) {
  const isRenegotiation = roundNumber > 1 && eventStatus === "ROUND_CLOSED";

  const renegotiationRequest = isRenegotiation
    ? await prisma.renegotiationSupplierRequest.findUnique({
        where: {
          eventSupplierId_roundNumber: {
            eventSupplierId,
            roundNumber: roundNumber - 1,
          },
        },
        select: {
          id: true,
          roundNumber: true,
          deadline: true,
          instructions: true,

          renegotiation: {
            select: {
              status: true,
            },
          },

          items: {
            select: {
              itemId: true,
              requestedQuantity: true,
              targetUnitPrice: true,
              originalQuotedQuantity: true,
              originalUnitPrice: true,
              currency: true,
              unit: true,
            },
          },
        },
      })
    : null;

  const hasActiveRenegotiation =
    renegotiationRequest?.renegotiation.status === "SENT";

  const now = new Date();

  const isRenegotiationOpen =
    !!renegotiationRequest &&
    hasActiveRenegotiation &&
    renegotiationRequest.deadline > now;

  const renegotiationItems = new Map(
    renegotiationRequest?.items.map((item) => [item.itemId, item]) ?? [],
  );

  return {
    isRenegotiation,
    hasActiveRenegotiation,
    isRenegotiationOpen,
    renegotiationRequest,
    renegotiationItems,
  };
}
