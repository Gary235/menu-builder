import { getMenu, getRestaurantBySlug } from "@/lib/db";
import { renderMenuPdf } from "@/lib/pdf";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const r = getRestaurantBySlug((await params).slug);
  if (!r) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const pdf = await renderMenuPdf(getMenu(r), { images: q.get("images") === "1", codes: q.get("codes") !== "0", appendix: q.get("appendix") === "1" });
  const dl = q.get("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${dl ? "attachment" : "inline"}; filename="carta-${r.slug}.pdf"`,
    },
  });
}
