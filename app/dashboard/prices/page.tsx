import { requireRestaurant } from "@/lib/auth";
import { getMenu } from "@/lib/db";
import BulkForm from "@/components/BulkForm";
export const metadata = { title: "Actualizar precios" };
export default async function Prices() {
  const menu = getMenu(await requireRestaurant());
  return (
    <div className="stack">
      <h1>Actualizar precios en bloque</h1>
      <p className="muted">Ej: &ldquo;+8% a todas las bebidas&rdquo;. Siempre ves una vista previa antes de aplicar.</p>
      <BulkForm cats={menu.categories.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
