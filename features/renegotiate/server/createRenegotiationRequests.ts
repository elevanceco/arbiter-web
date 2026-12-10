"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/db/prisma";
import { getSession } from "@/lib/auth/server";
import { sendEmail } from "@/lib/email/sendEmail";
import { Prisma } from "@/lib/generated/prisma/client";

// -----------------------------------------------------------------------------
// Input validation
// -----------------------------------------------------------------------------

const decimalStringSchema = z
  .string()
  .trim()
  .max(50)
  .regex(/^\d+(\.\d{1,4})?$/, "Enter a valid number.");

const optionalDecimalSchema = z
  .string()
  .nullable()
  .refine(
    (value) => value === null || decimalStringSchema.safeParse(value).success,
    "Enter a valid number.",
  );

const supplierRequestSchema = z.object({
  eventSupplierId: z.string().min(1).max(128),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid deadline."),
  instructions: z.string().max(5000).nullable(),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1).max(128),
        requestedQuantity: optionalDecimalSchema,
        targetUnitPrice: optionalDecimalSchema,
      }),
    )
    .min(1)
    .max(200),
});

const createRenegotiationSchema = z
  .object({
    eventId: z.string().min(1).max(128),
    suppliers: z.array(supplierRequestSchema).min(1).max(100),
  })
  .superRefine((payload, ctx) => {
    const supplierIds = payload.suppliers.map(
      (supplier) => supplier.eventSupplierId,
    );

    if (new Set(supplierIds).size !== supplierIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate suppliers are not allowed.",
        path: ["suppliers"],
      });
    }

    payload.suppliers.forEach((supplier, supplierIndex) => {
      const itemIds = supplier.items.map((item) => item.itemId);

      if (new Set(itemIds).size !== itemIds.length) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate items are not allowed.",
          path: ["suppliers", supplierIndex, "items"],
        });
      }
    });
  });

type CreateRenegotiationInput = z.infer<typeof createRenegotiationSchema>;

type ActionResult = {
  success: boolean;
  renegotiationId?: string;
  sentCount?: number;
  failedCount?: number;
  pendingCount?: number;
  error?: string;
  warning?: string;
};

type PreparedEmail = {
  requestId: string;
  email: string;
  companyName: string;
  eventTitle: string;
  eventId: string;
  deadline: Date;
  timezone: string;
  instructions: string | null;
  items: {
    itemName: string;
    unit: string;
    requestedQuantity: string | null;
    targetUnitPrice: string | null;
    currency: string;
  }[];
};

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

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

function parseOptionalDecimal(value: string | null): Prisma.Decimal | null {
  if (value === null || value.trim() === "") {
    return null;
  }

  const decimal = new Prisma.Decimal(value);

  if (
    !decimal.isFinite() ||
    decimal.lte(0) ||
    decimal.decimalPlaces() > 4 ||
    decimal.gte("100000000000000")
  ) {
    throw new Error("INVALID_DECIMAL");
  }

  return decimal;
}

/**
 * Converts a date-only value (YYYY-MM-DD) into the final millisecond
 * of that calendar day in the event's timezone.
 *
 * This avoids relying on the server's local timezone.
 */
function dateAtEndOfDayInTimezone(dateValue: string, timezone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);

  if (!match) {
    throw new Error("INVALID_DEADLINE");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const calendarDate = new Date(Date.UTC(year, month - 1, day));

  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) {
    throw new Error("INVALID_DEADLINE");
  }

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  // Desired local wall-clock time: 23:59:59.999.
  const desiredUtcTimestamp = Date.UTC(year, month - 1, day, 23, 59, 59, 999);

  let resultTimestamp = desiredUtcTimestamp;

  // Iteratively account for the timezone offset, including DST.
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = formatter.formatToParts(new Date(resultTimestamp));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );

    const localAsUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
      999,
    );

    resultTimestamp += desiredUtcTimestamp - localAsUtc;
  }

  const result = new Date(resultTimestamp);

  const finalParts = formatter.formatToParts(result);
  const finalValues = Object.fromEntries(
    finalParts.map((part) => [part.type, part.value]),
  );

  if (
    Number(finalValues.year) !== year ||
    Number(finalValues.month) !== month ||
    Number(finalValues.day) !== day
  ) {
    throw new Error("INVALID_DEADLINE");
  }

  return result;
}

function getApplicationBaseUrl(): string {
  const configuredUrl = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;

  if (!configuredUrl) {
    throw new Error("APP_URL_NOT_CONFIGURED");
  }

  const url = new URL(configuredUrl);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("INVALID_APP_URL");
  }

  return url.origin;
}

function formatDeadline(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: timezone,
  }).format(date);
}

function buildRenegotiationEmail(params: {
  eventTitle: string;
  companyName: string;
  eventUrl: string;
  deadline: Date;
  timezone: string;
  instructions: string | null;
  items: PreparedEmail["items"];
}) {
  const {
    eventTitle,
    companyName,
    eventUrl,
    deadline,
    timezone,
    instructions,
    items,
  } = params;

  const safeEventTitle = escapeHtml(eventTitle);
  const safeCompanyName = escapeHtml(companyName);
  const safeEventUrl = escapeHtml(eventUrl);
  const safeDeadline = escapeHtml(formatDeadline(deadline, timezone));

  const itemText = items
    .map((item) => {
      const quantity =
        item.requestedQuantity === null
          ? "No quantity change requested"
          : `Requested quantity: ${item.requestedQuantity} ${item.unit}`;

      const target =
        item.targetUnitPrice === null
          ? "No target price specified"
          : `Target unit price: ${item.currency} ${item.targetUnitPrice}`;

      return [item.itemName, quantity, target].join("\n");
    })
    .join("\n\n");

  const itemHtml = items
    .map((item) => {
      const quantity =
        item.requestedQuantity === null
          ? "No quantity change requested"
          : `Requested quantity: ${escapeHtml(item.requestedQuantity)} ${escapeHtml(item.unit)}`;

      const target =
        item.targetUnitPrice === null
          ? "No target price specified"
          : `Target unit price: ${escapeHtml(item.currency)} ${escapeHtml(item.targetUnitPrice)}`;

      return `
        <li style="margin-bottom: 16px;">
          <strong>${escapeHtml(item.itemName)}</strong>
          <br />
          <span>${quantity}</span>
          <br />
          <span>${target}</span>
        </li>
      `;
    })
    .join("");

  const text = `Hello ${companyName},

The buyer has requested a revised quotation for "${eventTitle}".

Please review the requested changes and submit your revised quotation by ${formatDeadline(deadline, timezone)}.

Requested items:

${itemText}

${instructions ? `Additional instructions:\n${instructions}\n\n` : ""}Access your sourcing event here:
${eventUrl}

Please use the same browser/device you used to access the original RFQ, as supplier access is tied to your existing secure session.

Any target prices shown are guidance only and are not binding.

Best regards,
The Arbiter Team`;

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: Arial, sans-serif; color: #334155; line-height: 1.6;">
        <div style="max-width: 600px; margin: 0 auto; padding: 32px 20px;">
          <h2 style="color: #0f172a;">Request for revised quotation</h2>

          <p>Hello ${safeCompanyName},</p>

          <p>
            The buyer has requested a revised quotation for
            <strong>${safeEventTitle}</strong>.
          </p>

          <p>
            Please review the requested changes and submit your revised
            quotation by <strong>${safeDeadline}</strong>.
          </p>

          <h3 style="color: #0f172a;">Requested items</h3>

          <ul style="padding-left: 20px;">
            ${itemHtml}
          </ul>

          ${
            instructions
              ? `
                <h3 style="color: #0f172a;">Additional instructions</h3>
                <p style="white-space: pre-wrap;">${escapeHtml(instructions)}</p>
              `
              : ""
          }

          <div style="margin: 32px 0;">
            <a
              href="${safeEventUrl}"
              style="
                display: inline-block;
                padding: 12px 24px;
                background-color: #2563eb;
                color: #ffffff;
                text-decoration: none;
                border-radius: 6px;
                font-weight: 600;
              "
            >
              View sourcing event
            </a>
          </div>

          <p style="font-size: 13px; color: #64748b;">
            Please use the same browser/device you used to access the
            original RFQ, as supplier access is tied to your existing
            secure session.
          </p>

          <p style="font-size: 13px; color: #64748b;">
            Any target prices shown are guidance only and are not binding.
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

// -----------------------------------------------------------------------------
// Server action
// -----------------------------------------------------------------------------

export async function createRenegotiationRequests(
  input: CreateRenegotiationInput,
): Promise<ActionResult> {
  try {
    // -------------------------------------------------------------------------
    // 1. Authenticate buyer.
    // -------------------------------------------------------------------------

    const session = await getSession();

    if (!session?.user?.id) {
      return {
        success: false,
        error: "You must be logged in to send renegotiation requests.",
      };
    }

    // -------------------------------------------------------------------------
    // 2. Validate input.
    // -------------------------------------------------------------------------

    const parsed = createRenegotiationSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        error: "Some renegotiation details are invalid. Please review them.",
      };
    }

    const payload = parsed.data;
    const now = new Date();

    // -------------------------------------------------------------------------
    // 3. Resolve and authorize buyer organization.
    // -------------------------------------------------------------------------

    const membership = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        organization: {
          type: "BUYER",
        },
        role: {
          in: ["OWNER", "ADMIN", "PROCUREMENT_USER"],
        },
      },
      select: {
        organizationId: true,
      },
    });

    if (!membership) {
      return {
        success: false,
        error: "You do not have permission to manage this sourcing event.",
      };
    }

    const organizationId = membership.organizationId;

    // -------------------------------------------------------------------------
    // 4. Create parent and supplier requests in one transaction.
    // -------------------------------------------------------------------------

    const preparedEmails = await prisma.$transaction(async (tx) => {
      const event = await tx.sourcingEvent.findFirst({
        where: {
          id: payload.eventId,
          organizationId,
        },
        select: {
          id: true,
          title: true,
          timezone: true,
          status: true,
          roundNumber: true,
        },
      });

      if (!event) {
        throw new Error("EVENT_NOT_FOUND");
      }

      // Renegotiation is available after the quotation round is closed,
      // not after the final event closure/award stage.
      if (event.status !== "ROUND_CLOSED") {
        throw new Error("EVENT_NOT_ELIGIBLE");
      }

      let timezone: string;

      try {
        // Validate timezone before creating any records.
        new Intl.DateTimeFormat("en", {
          timeZone: event.timezone,
        }).format(now);

        timezone = event.timezone;
      } catch {
        throw new Error("INVALID_TIMEZONE");
      }

      const eventSuppliers = await tx.eventSupplier.findMany({
        where: {
          eventId: event.id,
          id: {
            in: payload.suppliers.map((supplier) => supplier.eventSupplierId),
          },
        },
        include: {
          invitation: true,
          quotations: {
            where: {
              status: "SUBMITTED",
            },
            orderBy: {
              revisionNumber: "desc",
            },
            take: 1,
            include: {
              lines: {
                include: {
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

      if (eventSuppliers.length !== payload.suppliers.length) {
        throw new Error("SUPPLIER_SELECTION_MISMATCH");
      }

      const eventSupplierMap = new Map(
        eventSuppliers.map((supplier) => [supplier.id, supplier]),
      );

      const prepared: PreparedEmail[] = [];

      // Validate every supplier before creating the parent record.
      const validatedSuppliers = payload.suppliers.map((request) => {
        const eventSupplier = eventSupplierMap.get(request.eventSupplierId);

        if (!eventSupplier || eventSupplier.eventId !== event.id) {
          throw new Error("EVENT_SUPPLIER_MISMATCH");
        }

        const invitation = eventSupplier.invitation;
        console.log("invitation", invitation);
        console.log("eventSupplier", eventSupplier);
        console.log("event", event);

        if (
          !invitation ||
          invitation.eventId !== event.id ||
          invitation.eventSupplierId !== eventSupplier.id
        ) {
          throw new Error("INVITATION_NOT_AVAILABLE");
        }

        if (invitation.expiresAt <= now) {
          throw new Error("INVITATION_EXPIRED");
        }

        if (
          invitation.revokedAt ||
          invitation.status === "REVOKED" ||
          invitation.status === "EXPIRED"
        ) {
          throw new Error("INVITATION_NOT_AVAILABLE");
        }

        if (
          !invitation.email ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invitation.email.trim())
        ) {
          throw new Error("INVALID_SUPPLIER_EMAIL");
        }

        const latestQuotation = eventSupplier.quotations[0];

        if (!latestQuotation) {
          throw new Error("LATEST_QUOTATION_NOT_FOUND");
        }

        if (latestQuotation.lines.length === 0) {
          throw new Error("QUOTATION_HAS_NO_LINES");
        }

        // The submitted item selection must match the latest quotation.
        // This prevents clients from requesting changes to unrelated items
        // or silently omitting quoted items.
        const quotationLinesByItemId = new Map(
          latestQuotation.lines.map((line) => [line.itemId, line]),
        );

        if (
          request.items.length !== latestQuotation.lines.length ||
          request.items.some((item) => !quotationLinesByItemId.has(item.itemId))
        ) {
          throw new Error("ITEM_SELECTION_MISMATCH");
        }

        const deadline = dateAtEndOfDayInTimezone(request.deadline, timezone);

        if (deadline <= now) {
          throw new Error("DEADLINE_NOT_IN_FUTURE");
        }

        const items = request.items.map((item) => {
          const line = quotationLinesByItemId.get(item.itemId);

          if (!line) {
            throw new Error("ITEM_SELECTION_MISMATCH");
          }

          return {
            itemId: item.itemId,
            requestedQuantity: parseOptionalDecimal(item.requestedQuantity),
            targetUnitPrice: parseOptionalDecimal(item.targetUnitPrice),
            originalQuotedQuantity: line.quotedQuantity,
            originalUnitPrice: line.unitPrice,
            currency: latestQuotation.currency,
            unit: line.unit,
            itemName: line.item.name,
          };
        });

        return {
          eventSupplier,
          invitation,
          deadline,
          instructions: request.instructions?.trim() || null,
          items,
        };
      });

      // -----------------------------------------------------------------------
      // Create parent renegotiation.
      // -----------------------------------------------------------------------

      const renegotiation = await tx.renegotiation.create({
        data: {
          eventId: event.id,
          roundNumber: event.roundNumber,
          createdById: session.user.id,
          status: "SENT",
        },
      });

      // -----------------------------------------------------------------------
      // Create one private request per supplier.
      // -----------------------------------------------------------------------

      for (const supplier of validatedSuppliers) {
        const supplierRequest = await tx.renegotiationSupplierRequest.create({
          data: {
            renegotiationId: renegotiation.id,
            eventSupplierId: supplier.eventSupplier.id,
            roundNumber: event.roundNumber,
            deadline: supplier.deadline,
            instructions: supplier.instructions,
            emailStatus: "PENDING",
            items: {
              create: supplier.items.map((item) => ({
                itemId: item.itemId,
                requestedQuantity: item.requestedQuantity,
                targetUnitPrice: item.targetUnitPrice,

                // These values are sourced from the database,
                // never trusted from the client.
                originalQuotedQuantity: item.originalQuotedQuantity,
                originalUnitPrice: item.originalUnitPrice,
                currency: item.currency,
                unit: item.unit,
              })),
            },
          },
        });

        prepared.push({
          requestId: supplierRequest.id,
          email: supplier.invitation.email.trim(),
          companyName: supplier.invitation.companyName,
          eventTitle: event.title,
          eventId: event.id,
          deadline: supplier.deadline,
          timezone,
          instructions: supplier.instructions,
          items: supplier.items.map((item) => ({
            itemName: item.itemName,
            unit: item.unit,
            requestedQuantity: item.requestedQuantity?.toString() ?? null,
            targetUnitPrice: item.targetUnitPrice?.toString() ?? null,
            currency: item.currency,
          })),
        });
      }

      // -----------------------------------------------------------------------
      // Audit record.
      // -----------------------------------------------------------------------

      await tx.auditLog.create({
        data: {
          eventId: event.id,
          action: "Renegotiation Requests Created",
          actorType: "BUYER",
          actorUserId: session.user.id,
          metadata: {
            renegotiationId: renegotiation.id,
            supplierRequestCount: prepared.length,
          },
        },
      });

      // Re-open the round, increment the round number
      await prisma.sourcingEvent.update({
        where: {
          id: event.id,
        },
        data: {
          status: "OPEN",
          roundNumber: event.roundNumber + 1,
        },
      });

      return {
        renegotiationId: renegotiation.id,
        eventId: event.id,
        preparedEmails: prepared,
      };
    });

    // -------------------------------------------------------------------------
    // 5. Send supplier emails independently, after the transaction commits.
    // -------------------------------------------------------------------------

    let sentCount = 0;
    let failedCount = 0;
    let pendingCount = 0;

    let baseUrl: string | null = null;

    try {
      baseUrl = getApplicationBaseUrl();
    } catch {
      // Requests remain saved. Email attempts below will be marked failed.
    }

    await Promise.all(
      preparedEmails.preparedEmails.map(async (prepared) => {
        const attemptedAt = new Date();

        try {
          await prisma.renegotiationSupplierRequest.update({
            where: {
              id: prepared.requestId,
            },
            data: {
              emailLastAttemptAt: attemptedAt,
              emailFailureReason: null,
            },
          });

          if (!baseUrl) {
            throw new Error("EMAIL_CONFIGURATION_ERROR");
          }

          const eventUrl = new URL(
            `/supplier/events/${encodeURIComponent(prepared.eventId)}`,
            baseUrl,
          ).toString();

          const emailContent = buildRenegotiationEmail({
            eventTitle: prepared.eventTitle,
            companyName: prepared.companyName,
            eventUrl,
            deadline: prepared.deadline,
            timezone: prepared.timezone,
            instructions: prepared.instructions,
            items: prepared.items,
          });

          await sendEmail({
            to: prepared.email,
            subject: `Request for revised quotation: ${prepared.eventTitle}`,
            text: emailContent.text,
            html: emailContent.html,
          });
        } catch {
          failedCount++;

          try {
            await prisma.renegotiationSupplierRequest.update({
              where: {
                id: prepared.requestId,
              },
              data: {
                emailStatus: "FAILED",
                emailFailureReason:
                  "Email delivery failed. Please retry delivery.",
              },
            });
          } catch {
            // The request remains saved. If status persistence also fails,
            // it remains in its previous state and requires investigation.
            pendingCount++;
          }

          return;
        }

        // The provider accepted the email. Persist delivery status separately
        // so a database update failure does not cause a duplicate email send.
        try {
          await prisma.renegotiationSupplierRequest.update({
            where: {
              id: prepared.requestId,
            },
            data: {
              emailStatus: "SENT",
              emailSentAt: new Date(),
              emailFailureReason: null,
            },
          });

          sentCount++;
        } catch {
          // Email was accepted by the provider, but delivery status could
          // not be persisted. Leave it for reconciliation rather than
          // sending the email a second time automatically.
          pendingCount++;
        }
      }),
    );

    // -------------------------------------------------------------------------
    // 6. Revalidate buyer pages.
    // -------------------------------------------------------------------------

    revalidatePath(`/events/${preparedEmails.eventId}`);
    revalidatePath(`/events/${preparedEmails.eventId}/renegotiate`);

    // A successful result means the requests were saved.
    // Email delivery status is reported separately.
    return {
      success: true,
      renegotiationId: preparedEmails.renegotiationId,
      sentCount,
      failedCount,
      pendingCount,
      ...(failedCount > 0 || pendingCount > 0
        ? {
            warning:
              "The requests were saved, but not all supplier emails could be confirmed as sent. Review the email delivery statuses before retrying.",
          }
        : {}),
    };
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        EVENT_NOT_FOUND: "Sourcing event not found.",
        EVENT_NOT_ELIGIBLE:
          "Renegotiation requests can only be created after the quotation round has been closed.",
        SUPPLIER_SELECTION_MISMATCH:
          "One or more selected suppliers do not belong to this sourcing event.",
        EVENT_SUPPLIER_MISMATCH:
          "A supplier record does not belong to this sourcing event.",
        INVITATION_EXPIRED:
          "One or more supplier invitations have expired. Please reissue the expired invitations to generate new access links before continuing.",
        INVITATION_NOT_AVAILABLE:
          "One or more supplier invitations are revoked, or unavailable. Please resolve their access before sending requests.",
        INVALID_SUPPLIER_EMAIL:
          "One or more suppliers do not have a valid invitation email address.",
        LATEST_QUOTATION_NOT_FOUND:
          "A selected supplier does not have a submitted quotation.",
        QUOTATION_HAS_NO_LINES:
          "A selected supplier's latest quotation has no items.",
        ITEM_SELECTION_MISMATCH:
          "The requested items do not match a supplier's latest quotation. Refresh the page and try again.",
        INVALID_DECIMAL:
          "One or more quantities or target prices are invalid. Use a positive number with up to four decimal places.",
        INVALID_DEADLINE: "One or more response deadlines are invalid.",
        DEADLINE_NOT_IN_FUTURE:
          "Every response deadline must be in the future.",
        INVALID_TIMEZONE:
          "The sourcing event has an invalid timezone configuration.",
      };

      if (messages[error.message]) {
        return {
          success: false,
          error: messages[error.message],
        };
      }
    }
    return {
      success: false,
      error:
        "Something went wrong while creating the renegotiation requests. Please try again. Error Message: " +
        (error instanceof Error ? error.message : String(error)),
    };
  }
}
