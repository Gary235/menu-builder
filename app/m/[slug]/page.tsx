import { notFound } from "next/navigation";
import type { Metadata } from "next";
import MenuView from "@/components/MenuView";
import { getMenu, getRestaurantBySlug } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = getRestaurantBySlug((await params).slug);
  return r ? { title: `${r.name} - Carta`, description: r.tagline || `Carta digital de ${r.name}` } : {};
}

export default async function PublicMenu({ params }: { params: Promise<{ slug: string }> }) {
  const r = getRestaurantBySlug((await params).slug);
  if (!r) notFound();
  return <MenuView menu={getMenu(r)} />;
}
