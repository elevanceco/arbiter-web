import { redirect } from "next/navigation";
import { getRenegotiationEvent } from "@/features/renegotiate/server/getRenegotiationEvent";
import { RenegotiationPageContent } from "@/components/events/renegotiate/RenegotiationPageContent";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function RenegotiationPage({ params }: PageProps) {
  const { id } = await params;

  const result = await getRenegotiationEvent(id);

  if (result.state === "UNAUTHENTICATED") {
    redirect("/login");
  }

  if (result.state === "UNVERIFIED") {
    redirect("/verify-email");
  }

  if (result.state === "ONBOARDING_REQUIRED") {
    redirect("/onboarding");
  }

  if (result.state === "NOT_FOUND") {
    redirect(`/events/${id}`);
  }

  if (result.state !== "RESOLVED") {
    redirect(`/events/${id}`);
  }

  return <RenegotiationPageContent event={result.event} />;
}
