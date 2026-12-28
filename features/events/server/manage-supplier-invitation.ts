"use server";

import "server-only";

import { prisma } from "@/lib/db/prisma";
import { sendEmail } from "@/lib/email/sendEmail";
import {
  generateInvitationToken,
  hashInvitationToken,
} from "@/lib/supplier-auth/invitation";
import {
  EventSupplierStatus,
  SourcingEventStatus,
} from "@/lib/generated/prisma/enums";
import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";
import {
  createSupplierSession,
  SupplierSessionError,
} from "@/lib/supplier-auth/session";

const INVITATION_EXPIRY_DAYS = 7;

type ActionResult = {
  success: boolean;
  error?: string;
};

const INVITATION_MANAGEMENT_STATUSES = new Set<SourcingEventStatus>([
  SourcingEventStatus.DRAFT,
  SourcingEventStatus.SCHEDULED,
  SourcingEventStatus.INVITATION_PENDING,
  SourcingEventStatus.OPEN,
  SourcingEventStatus.ROUND_CLOSED,
]);

function canManageInvitations(status: SourcingEventStatus): boolean {
  return INVITATION_MANAGEMENT_STATUSES.has(status);
}

function getInvitationBaseUrl(): string {
  const configuredUrl = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;

  if (!configuredUrl) {
    throw new Error("APP_URL is not configured.");
  }

  const url = new URL(configuredUrl);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Invalid application URL.");
  }

  return url.origin;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function buildReplacementInvitationEmail(params: {
  eventTitle: string;
  companyName: string;
  contactName: string | null;
  invitationUrl: string;
  expiresAt: Date;
}) {
  const { eventTitle, companyName, contactName, invitationUrl, expiresAt } =
    params;

  const greeting = contactName
    ? `Hello ${contactName},`
    : `Hello ${companyName},`;

  const expiryText = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(expiresAt);

  const text = `${greeting}

A replacement invitation link has been issued for the sourcing event "${eventTitle}" on Arbiter.

Company: ${companyName}

Use your new private invitation link:
${invitationUrl}

This link expires on ${expiryText} UTC.

Your previous invitation link is no longer valid.

Best regards,
The Arbiter Team`;

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: Arial, sans-serif; color: #334155; line-height: 1.6;">
        <div style="max-width: 600px; margin: 0 auto; padding: 32px 20px;">
          <h2 style="color: #0f172a;">Your invitation link has been updated</h2>

          <p>${escapeHtml(greeting)}</p>

          <p>
            A replacement invitation link has been issued for the sourcing
            event <strong>${escapeHtml(eventTitle)}</strong> on Arbiter.
          </p>

          <p>
            <strong>Company:</strong> ${escapeHtml(companyName)}
          </p>

          <div style="margin: 32px 0;">
            <a
              href="${escapeHtml(invitationUrl)}"
              style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;"
            >
              Access Sourcing Event
            </a>
          </div>

          <p style="font-size: 14px; color: #64748b;">
            This link expires on ${escapeHtml(expiryText)} UTC.
          </p>

          <p style="font-size: 14px; color: #64748b;">
            Your previous invitation link is no longer valid.
          </p>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;" />

          <p style="font-size: 13px; color: #94a3b8;">
            Best regards,<br />
            The Arbiter Team
          </p>
        </div>
      </body>
    </html>
  `;

  return { text, html };
}

async function getAuthorizedEventSupplier(
  eventSupplierId: string,
  organizationId: string,
) {
  return prisma.eventSupplier.findFirst({
    where: {
      id: eventSupplierId,
      event: {
        organizationId,
      },
    },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          status: true,
          organizationId: true,
        },
      },
      invitation: true,
    },
  });
}

/**
 * Reissue the invitation with a fresh secret.
 * The previous token and all sessions for the invitation are invalidated.
 */
export async function sendNewSupplierInvitationLink(
  eventSupplierId: string,
): Promise<ActionResult> {
  try {
    if (!eventSupplierId) {
      return { success: false, error: "Invalid supplier invitation." };
    }

    const organizationContext = await resolveOrganizationContext();
    const organizationId = organizationContext.organization?.id;

    if (!organizationId) {
      return {
        success: false,
        error: "You must be logged in to a buyer organization.",
      };
    }

    if (!process.env.RESEND_API_KEY) {
      return {
        success: false,
        error: "Email sending is not configured.",
      };
    }

    const baseUrl = getInvitationBaseUrl();

    const eventSupplier = await getAuthorizedEventSupplier(
      eventSupplierId,
      organizationId,
    );

    if (!eventSupplier || !eventSupplier.invitation) {
      return {
        success: false,
        error: "Supplier invitation not found.",
      };
    }

    const invitation = eventSupplier.invitation;
    const event = eventSupplier.event;

    if (
      invitation.eventId !== event.id ||
      invitation.eventSupplierId !== eventSupplier.id ||
      invitation.supplierId !== eventSupplier.supplierId
    ) {
      return {
        success: false,
        error: "Invitation ownership validation failed.",
      };
    }

    if (!canManageInvitations(event.status)) {
      return {
        success: false,
        error: "Invitations cannot be changed for this event.",
      };
    }

    if (
      eventSupplier.status === EventSupplierStatus.ACCEPTED ||
      eventSupplier.status === EventSupplierStatus.DECLINED ||
      eventSupplier.status === EventSupplierStatus.REVOKED
    ) {
      return {
        success: false,
        error: "This supplier is no longer eligible for re-invitation.",
      };
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + INVITATION_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
    );

    const rawToken = generateInvitationToken();
    const tokenHash = hashInvitationToken(rawToken);

    // Rotate the invitation and revoke all sessions in one transaction.

    await prisma.$transaction(async (tx) => {
      // 1. Rotate the token only if the invitation still matches the version we originally read.
      const rotation = await tx.eventSupplierInvitation.updateMany({
        where: {
          id: invitation.id,
          eventId: event.id,
          eventSupplierId: eventSupplier.id,
          tokenHash: invitation.tokenHash,
          status: invitation.status,
          revokedAt: invitation.revokedAt,
        },
        data: {
          tokenHash,
          status: "PENDING",
          expiresAt,
          revokedAt: null,
        },
      });

      // If another request changed the invitation,
      // abort the transaction.
      if (rotation.count !== 1) {
        throw new Error("INVITATION_CHANGED");
      }

      // 2. Revoke sessions only after this request
      //    successfully rotated the invitation.
      await tx.supplierEventSession.updateMany({
        where: {
          invitationId: invitation.id,
          eventId: event.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      // 3. Update the participation status.
      await tx.eventSupplier.update({
        where: {
          id: eventSupplier.id,
        },
        data: {
          status: EventSupplierStatus.INVITED,
        },
      });
    });

    const invitationUrl = `${baseUrl}/supplier/invitations/${encodeURIComponent(rawToken)}`;

    const email = buildReplacementInvitationEmail({
      eventTitle: event.title,
      companyName: invitation.companyName,
      contactName: invitation.contactName,
      invitationUrl,
      expiresAt,
    });

    try {
      await sendEmail({
        to: invitation.email,
        subject: `Updated invitation to ${event.title}`,
        text: email.text,
        html: email.html,
      });
    } catch {
      // Only revoke this token if it is still the current token.
      // Never log the raw token or invitation URL.
      await prisma.eventSupplierInvitation.updateMany({
        where: {
          id: invitation.id,
          eventId: event.id,
          tokenHash,
          status: "PENDING",
        },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
        },
      });

      await prisma.supplierEventSession.updateMany({
        where: {
          invitationId: invitation.id,
          eventId: event.id,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      return {
        success: false,
        error:
          "The new invitation link was created, but the email could not be sent. Please try again.",
      };
    }

    // Update last email sent date only if the email was sent successfully
    await prisma.eventSupplierInvitation.updateMany({
      where: {
        id: invitation.id,
        eventId: event.id,
        tokenHash,
        status: "PENDING",
        revokedAt: null,
      },
      data: {
        lastEmailSentAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_CHANGED") {
      return {
        success: false,
        error: "The invitation was just changed. Refresh and try again.",
      };
    }

    return {
      success: false,
      error: "Something went wrong while reissuing the invitation.",
    };
  }
}

/**
 * Extend the existing invitation's expiry without rotating its token.
 */
export async function extendSupplierInvitationExpiry(
  eventSupplierId: string,
  expiresAtInput: Date,
): Promise<ActionResult> {
  try {
    if (!eventSupplierId || !(expiresAtInput instanceof Date)) {
      return { success: false, error: "Invalid invitation expiry." };
    }

    const newExpiresAt = new Date(expiresAtInput);

    if (!Number.isFinite(newExpiresAt.getTime())) {
      return { success: false, error: "Invalid invitation expiry date." };
    }

    const organizationContext = await resolveOrganizationContext();
    const organizationId = organizationContext.organization?.id;

    if (!organizationId) {
      return {
        success: false,
        error: "You must be logged in to a buyer organization.",
      };
    }

    const eventSupplier = await getAuthorizedEventSupplier(
      eventSupplierId,
      organizationId,
    );

    if (!eventSupplier || !eventSupplier.invitation) {
      return {
        success: false,
        error: "Supplier invitation not found.",
      };
    }

    const invitation = eventSupplier.invitation;
    const event = eventSupplier.event;

    if (
      invitation.eventId !== event.id ||
      invitation.eventSupplierId !== eventSupplier.id ||
      invitation.supplierId !== eventSupplier.supplierId
    ) {
      return {
        success: false,
        error: "Invitation ownership validation failed.",
      };
    }

    if (!canManageInvitations(event.status)) {
      return {
        success: false,
        error: "Invitations cannot be changed for this event.",
      };
    }

    if (
      (invitation.status !== "PENDING" && invitation.status !== "ACCEPTED") ||
      invitation.revokedAt
    ) {
      return {
        success: false,
        error: "Only active or expired pending invitations can be extended.",
      };
    }

    const result = await prisma.eventSupplierInvitation.updateMany({
      where: {
        id: invitation.id,
        eventId: event.id,
        eventSupplierId: eventSupplier.id,
        status: "PENDING",
        revokedAt: null,
        expiresAt: invitation.expiresAt,
      },
      data: {
        expiresAt: newExpiresAt,
      },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "The invitation changed. Refresh and try again.",
      };
    }

    // Create new supplier event session
    createSupplierSession(prisma, invitation);

    return { success: true };
  } catch (error) {
    if (error instanceof SupplierSessionError) {
      return {
        success: false,
        error: `Error: ${error.code}`,
      };
    }
    return {
      success: false,
      error: "Something went wrong while extending the invitation.",
    };
  }
}

/**
 * Revoke supplier access to this event invitation.
 */
export async function revokeSupplierInvitation(
  eventSupplierId: string,
): Promise<ActionResult> {
  try {
    if (!eventSupplierId) {
      return { success: false, error: "Invalid supplier invitation." };
    }

    const organizationContext = await resolveOrganizationContext();
    const organizationId = organizationContext.organization?.id;

    if (!organizationId) {
      return {
        success: false,
        error: "You must be logged in to a buyer organization.",
      };
    }

    const eventSupplier = await getAuthorizedEventSupplier(
      eventSupplierId,
      organizationId,
    );

    if (!eventSupplier || !eventSupplier.invitation) {
      return {
        success: false,
        error: "Supplier invitation not found.",
      };
    }

    const invitation = eventSupplier.invitation;
    const event = eventSupplier.event;

    if (
      invitation.eventId !== event.id ||
      invitation.eventSupplierId !== eventSupplier.id ||
      invitation.supplierId !== eventSupplier.supplierId
    ) {
      return {
        success: false,
        error: "Invitation ownership validation failed.",
      };
    }

    if (!canManageInvitations(event.status)) {
      return {
        success: false,
        error: "Invitations cannot be changed for this event.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.eventSupplierInvitation.updateMany({
        where: {
          id: invitation.id,
          eventId: event.id,
          eventSupplierId: eventSupplier.id,
          revokedAt: null,
        },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
        },
      });

      await tx.supplierEventSession.updateMany({
        where: {
          invitationId: invitation.id,
          eventId: event.id,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      await tx.eventSupplier.update({
        where: {
          id: eventSupplier.id,
        },
        data: {
          status: EventSupplierStatus.REVOKED,
        },
      });
    });

    return { success: true };
  } catch {
    return {
      success: false,
      error: "Something went wrong while revoking the invitation.",
    };
  }
}
