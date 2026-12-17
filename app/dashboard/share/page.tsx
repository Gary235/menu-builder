import { requireRestaurant } from "@/lib/auth";
import { baseUrl } from "@/lib/baseurl";
import { parseQr } from "@/lib/qrstyle";
import QrStudio from "@/components/QrStudio";
import PdfDownload from "@/components/PdfDownload";
import { getMenu } from "@/lib/db";
import { hasNutrition, parseNutrition } from "@/lib/nutrition";
export const metadata = { title: "QR y PDF" };
export default async function Share() {
  const r = await requireRestaurant();
  const url = `${await baseUrl()}/m/${r.slug}`;
  const items = getMenu(r).categories.flatMap((c) => c.items);
  const hasLogo = /^\/uploads\/[a-f0-9]{24}\.(png|jpg|webp)$/.test(r.logo_url);
  return (
    <div className="stack">
      <h1>Compartir tu carta</h1>
      <p>Link publico: <a href={url} target="_blank" rel="noopener"><b>{url}</b></a></p>
      <QrStudio slug={r.slug} initial={parseQr(r.qr_style)} hasLogo={hasLogo} brand={r.primary_color} url={url} />
      <section className="card stack" aria-labelledby="pdf-h">
        <h2 id="pdf-h">Carta en PDF para imprimir</h2>
        <PdfDownload slug={r.slug} hasImages={items.some((i) => i.images.length > 0)} hasNutrition={items.some((i) => hasNutrition(parseNutrition(i.nutrition)))} />
        <p className="muted">El PDF usa tu plantilla, colores y tipografia, omite los productos agotados y no corta categorias entre paginas. El QR siempre apunta a la carta online, asi que no hace falta reimprimirlo cuando cambias precios.</p>
      </section>
    </div>
  );
}
