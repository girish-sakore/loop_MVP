import { notFound, redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth-session";
import { hasPremium } from "@/lib/premium";
import { getEditionById } from "@/features/editions/edition-content";
import { orderNodes } from "@/features/editions/node-order";

type PageProps = { params: Promise<{ editionId: string }> };

export default async function ReplayStartPage({ params }: PageProps) {
  const { editionId } = await params;

  const session = await getAuthSession();
  if (!session?.user) redirect("/login");
  if (!hasPremium(session.user.id)) redirect("/pricing");

  const edition = await getEditionById(editionId);
  if (!edition) notFound();

  const first = orderNodes(edition.nodes)[0];
  if (!first) notFound();

  redirect(`/replay/${edition.id}/${first.id}`);
}