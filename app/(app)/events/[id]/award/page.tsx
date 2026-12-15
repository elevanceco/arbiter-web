import { notFound } from "next/navigation";
import { getAwardWorkspace } from "@/features/events/server/getAwardWorkspace";
import { AwardWorkspace } from "@/components/events/award/AwardWorkspace";
import { createAwardAction } from "@/features/awards/server/action/createAwardAction";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function AwardPage({ params }: PageProps) {
  const { id } = await params;

  const data = await getAwardWorkspace(id);

  if (!data) {
    notFound();
  }

  return <AwardWorkspace data={data} onAward={createAwardAction} />;
}
