import PDFDocument from "pdfkit";
import { DATA_DIR, getRestaurantBySlug } from "@/lib/db";
import { baseUrl } from "@/lib/baseurl";
import { normalizeQr, parseQr } from "@/lib/qrstyle";
import { renderQrSvg } from "@/lib/qrrender";
import { logoDataUri, qrPng } from "@/lib/qrverify";

export const dynamic = "force-dynamic";

// /m/<slug>/qr?format=png|svg|pdf&download=1&size=1024   (+ optional style overrides for live preview: fg,bg,dots,corners,frame,caption,icon,iconSize)
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = getRestaurantBySlug(slug);
  if (!r) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const f = q.get("format");
  const format = f === "svg" ? "svg" : f === "pdf" ? "pdf" : "png";
  const size = Math.min(3000, Math.max(200, Number(q.get("size")) || 1024));
  const saved = parseQr(r.qr_style);
  const style = q.has("fg") || q.has("dots") || q.has("icon") || q.has("frame")
    ? normalizeQr({ ...saved, ...Object.fromEntries(["fg", "bg", "dots", "corners", "frame", "caption", "icon", "iconSize"].filter((k) => q.has(k)).map((k) => [k, q.get(k)!])) })
    : saved;
  const target = `${await baseUrl()}/m/${r.slug}`;
  const svg = renderQrSvg(target, style, { logoDataUri: logoDataUri(r.logo_url, DATA_DIR) });
  const headers: Record<string, string> = { "Cache-Control": "no-cache" };
  if (q.get("download")) headers["Content-Disposition"] = `attachment; filename="qr-${r.slug}.${format}"`;
  if (format === "svg") return new Response(svg, { headers: { ...headers, "Content-Type": "image/svg+xml" } });
  if (format === "png") return new Response(new Uint8Array(await qrPng(svg, size)), { headers: { ...headers, "Content-Type": "image/png" } });
  // PDF: A4 poster, QR as a 2400px raster (crisp at 15 cm)
  const png = await qrPng(svg, 2400);
  const pdf = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 0, info: { Title: `QR ${r.name}`, Author: r.name } });
    const chunks: Buffer[] = []; doc.on("data", (c: Buffer) => chunks.push(c)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    const W = doc.page.width;
    doc.font("Helvetica-Bold").fontSize(26).fillColor("#111").text(r.name, 40, 70, { width: W - 80, align: "center" });
    doc.image(png, (W - 400) / 2, 150, { fit: [400, 520] });
    doc.font("Helvetica").fontSize(12).fillColor("#444").text(target, 40, 740, { width: W - 80, align: "center" });
    doc.end();
  });
  return new Response(new Uint8Array(pdf), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
