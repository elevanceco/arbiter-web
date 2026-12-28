type AwardEmailParams = {
  supplierName: string;
  eventTitle: string;
  outcome: "AWARDED" | "NOT_AWARDED";
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function buildAwardEmail({
  supplierName,
  eventTitle,
  outcome,
}: AwardEmailParams) {
  const isAwarded = outcome === "AWARDED";

  const safeSupplierName = escapeHtml(supplierName);
  const safeEventTitle = escapeHtml(eventTitle);

  const subject = isAwarded
    ? `Congratulations! You've been awarded ${eventTitle}`
    : `RFQ Update: ${eventTitle}`;

  const heading = isAwarded
    ? "Congratulations!"
    : "Thank You for Participating";

  const message = isAwarded
    ? `We are pleased to inform you that your company has been selected as the awarded supplier for the following Request for Quotation (RFQ):`
    : `Thank you for participating in our Request for Quotation (RFQ). After careful evaluation of the submitted quotations, we regret to inform you that your company has not been selected for this RFQ.`;

  const closing = isAwarded
    ? `Your quotation has been successfully selected by the buyer. We appreciate your participation and look forward to working with you.`
    : `We sincerely appreciate the time and effort your company invested in preparing and submitting your quotation. We encourage you to participate in our upcoming sourcing opportunities.`;

  const text = `
Dear ${supplierName},

${heading}

${message}

RFQ: ${eventTitle}

${closing}

Please log in to your Arbiter account to review the RFQ details and any further information.

Thank you for participating in Arbiter.

Best regards,
Arbiter Team
Simplifying Procurement. Building Better Partnerships.
`.trim();

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:32px 16px;background-color:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;padding:36px 32px;">
      <div style="margin-bottom:28px;">
        <h2 style="margin:0;color:#18181b;font-size:24px;">
          Arbiter
        </h2>
      </div>

      <h1 style="font-size:24px;margin:0 0 20px;color:${isAwarded ? "#15803d" : "#18181b"};">
        ${heading}
      </h1>

      <p style="font-size:15px;line-height:1.7;">
        Dear ${safeSupplierName},
      </p>

      <p style="font-size:15px;line-height:1.7;">
        ${message}
      </p>

      <div style="margin:24px 0;padding:20px;background:#f4f4f5;border-radius:8px;">
        <p style="margin:0 0 8px;font-size:12px;color:#71717a;text-transform:uppercase;">
          Request for Quotation
        </p>
        <p style="margin:0;font-size:17px;font-weight:bold;color:#18181b;">
          ${safeEventTitle}
        </p>
      </div>

      <p style="font-size:15px;line-height:1.7;">
        ${closing}
      </p>

      <p style="font-size:15px;line-height:1.7;">
        Please re-access the invitation link to review the RFQ details and any further information.
      </p>

      <p style="font-size:15px;line-height:1.7;">
        Thank you for participating in Arbiter.
      </p>

      <div style="margin-top:32px;padding-top:24px;border-top:1px solid #e4e4e7;">
        <p style="margin:0;font-size:14px;font-weight:bold;">
          Arbiter Team
        </p>
        <p style="margin:6px 0 0;font-size:12px;color:#71717a;">
          Simplifying Procurement. Building Better Partnerships.
        </p>
      </div>
    </div>
  </body>
</html>
`.trim();

  return {
    subject,
    text,
    html,
  };
}
