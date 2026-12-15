"use server";

import { createAuditLog } from "@/features/audit/server/createAuditLog";
import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";
import { prisma } from "@/lib/db/prisma";
import { revalidatePath } from "next/cache";

export async function openRoundAction(eventId: string) {
  const organizationContext = await resolveOrganizationContext();
  const organizationId = organizationContext.organization?.id;
  if (!organizationId) throw new Error("Organization not found");

  const accepted = await prisma.eventSupplier.count({
    where: { eventId, status: "ACCEPTED" },
  });
  if (accepted < 1) {
    return {
      success: false,
      error: "At least one supplier must accept first",
    };
  }

  const { count } = await prisma.sourcingEvent.updateMany({
    where: { id: eventId, status: "INVITATION_PENDING" },
    data: { status: "OPEN" },
  });

  if (count === 0) {
    return {
      success: false,
      error: "Event is not awaiting invitations",
    };
  }

  revalidatePath("/events");
  revalidatePath(`/events/${eventId}`);

  return { success: true };
}

export async function closeRoundAction(eventId: string) {
  try {
    const organizationContext = await resolveOrganizationContext();
    const organizationId = organizationContext.organization?.id;

    if (!organizationId) {
      return { success: false, error: "Organization not found" };
    }

    const event = await prisma.sourcingEvent.findFirst({
      where: {
        id: eventId,
        organizationId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!event) {
      return { success: false, error: "RFQ not found" };
    }

    if (event.status !== "OPEN") {
      return {
        success: false,
        error: "Only open RFQs can be closed",
      };
    }

    await prisma.$transaction(async (tx) => {
      const result = await tx.sourcingEvent.updateMany({
        where: {
          id: event.id,
          organizationId,
          status: "OPEN",
        },
        data: {
          status: "ROUND_CLOSED",
          closedAt: new Date(),
        },
      });

      // Protect against concurrent status changes.
      if (result.count !== 1) {
        throw new Error("RFQ is no longer open");
      }

      await createAuditLog({
        tx,
        eventId: event.id,
        action: "Close Round",
        actorType: "BUYER",
        metadata: {
          previousStatus: "OPEN",
          newStatus: "CLOSED",
        },
      });
    });

    revalidatePath("/events");
    revalidatePath(`/events/${event.id}`);

    return { success: true };
  } catch (error) {
    console.error("Failed to close RFQ:", error);

    return {
      success: false,
      error: "Failed to close RFQ",
    };
  }
}

export async function closerRFQAction(eventId: string) {
  try {
    const organizationContext = await resolveOrganizationContext();
    const organizationId = organizationContext.organization?.id;

    if (!organizationId) {
      return { success: false, error: "Organization not found" };
    }

    const event = await prisma.sourcingEvent.findFirst({
      where: {
        id: eventId,
        organizationId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!event) {
      return { success: false, error: "RFQ not found" };
    }

    if (event.status !== "ROUND_CLOSED") {
      return {
        success: false,
        error: "You have to close the round first before closing the bidding",
      };
    }

    await prisma.$transaction(async (tx) => {
      const result = await tx.sourcingEvent.updateMany({
        where: {
          id: event.id,
          organizationId,
          status: "ROUND_CLOSED",
        },
        data: {
          status: "CLOSED",
          closedAt: new Date(),
        },
      });

      // Protect against concurrent status changes.
      if (result.count !== 1) {
        throw new Error("RFQ is no longer in the expected state");
      }

      await createAuditLog({
        tx,
        eventId: event.id,
        action: "Close RFQ",
        actorType: "BUYER",
        metadata: {
          previousStatus: "ROUND_CLOSED",
          newStatus: "BIDDING_CLOSED",
        },
      });
    });

    revalidatePath("/events");
    revalidatePath(`/events/${event.id}`);

    return { success: true };
  } catch (error) {
    console.error("Failed to close RFQ:", error);

    return {
      success: false,
      error: "Failed to close RFQ",
    };
  }
}
