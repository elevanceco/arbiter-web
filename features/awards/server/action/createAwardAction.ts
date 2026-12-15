"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/lib/generated/prisma/client";

import { resolveOrganizationContext } from "@/features/organizations/server/resolveOrganization";

import { awardSupplier } from "../awardSupplier";
import { awardSupplierSchema } from "../../validations/award.schema";

type CreateAwardActionResult =
  | { success: true }
  | { success: false; error: string };

export async function createAwardAction(
  input: unknown,
): Promise<CreateAwardActionResult> {
  const parsed = awardSupplierSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid award details.",
    };
  }

  const context = await resolveOrganizationContext();

  switch (context.state) {
    case "UNAUTHENTICATED":
      redirect("/sign-in");

    case "UNVERIFIED":
      redirect("/verify-email");

    case "ONBOARDING_REQUIRED":
      redirect("/onboarding");

    case "RESOLVED":
      break;
  }

  // Adapt these property names to your actual context type.
  const userId = context.user.id;
  const organizationId = context.organization.id;
  const role = context.membership.role;

  // VIEWER must never be allowed to award.
  if (!["OWNER", "ADMIN", "PROCUREMENT_USER"].includes(role)) {
    return {
      success: false,
      error: "You do not have permission to award this RFQ.",
    };
  }

  try {
    await awardSupplier({
      ...parsed.data,
      organizationId,
      awardedById: userId,
    });

    revalidatePath(`/events/${parsed.data.eventId}`);
    revalidatePath(`/events/${parsed.data.eventId}/award`);
    revalidatePath("/events");

    return { success: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      return {
        success: false,
        error:
          "This RFQ may already have been awarded. Refresh the page and try again.",
      };
    }

    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }

    return {
      success: false,
      error: "Unable to record the award. Please try again.",
    };
  }
}
