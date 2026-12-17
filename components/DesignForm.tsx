"use client";
import { useMemo, useState } from "react";
import { saveDesign } from "@/app/actions";
import { FONTS, TEMPLATES, templateById } from "@/lib/templates";
import type { ItemImage, MenuData, Restaurant } from "@/lib/db";
import PhotoField from "./PhotoField";
import ActionForm from "./ActionForm";
import MenuView from "./MenuView";

type CatItem = { id: number; name: string; description: string; price: number; photo_url: string; available: number; nutrition: string; allergens: string; diets: string; images: ItemImage[] };
type Cat = { id: number; name: string; items: CatItem[] };

const SAMPLE: Cat[] = [
  { id: -1, name: "Para empezar", items: [
    { id: -1, name: "Provoleta a la parrilla", description: "Con oregano y aceite de oliva", price: 9800, photo_url: "", available: 1, nutrition: "", allergens: "", diets: "", images: [] },
    { id: -2, name: "Empanadas (unidad)", description: "", price: 2600, photo_url: "", available: 1, nutrition: "", allergens: "", diets: "", images: [] }] },
  { id: -2, name: "Principales", items: [
    { id: -3, name: "Bife de chorizo", description: "400 g, a punto", price: 24500, photo_url: "", available: 1, nutrition: "", allergens: "", diets: "", images: [] },
    { id: -4, name: "Milanesa napolitana", description: "Con papas fritas", price: 15900, photo_url: "", available: 0, nutrition: "", allergens: "", diets: "", images: [] }] },
];

export default function DesignForm({ r, cats }: { r: Restaurant; cats: Cat[] }) {
  const [v, setV] = useState({ name: r.name, tagline: r.tagline, template: r.template, primary: r.primary_color, accent: r.accent_color, font: r.font, logo: r.logo_url, slug: r.slug });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((o) => ({ ...o, [k]: e.target.value }));
  const real = cats.filter((c) => c.items.length).slice(0, 4).map((c) => ({ ...c, items: c.items.slice(0, 5) }));
  const preview = useMemo<MenuData>(() => ({
    restaurant: { ...r, name: v.name || "Tu restaurante", tagline: v.tagline, template: v.template, primary_color: v.primary, accent_color: v.accent, font: v.font, logo_url: v.logo },
    categories: (real.length ? real : SAMPLE).map((c, i) => ({ ...c, restaurant_id: r.id, kind: "food", position: i, items: c.items.map((it, j) => ({ ...it, restaurant_id: r.id, category_id: c.id, position: j })) })),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [v, r]);
  const tpl = templateById(v.template);
  return (
    <div className="design-grid">
      <ActionForm action={saveDesign} className="card stack" label="Guardar cambios" pendingLabel="Guardando..." btnClass="btn primary">
        <h2>Datos</h2>
        <div className="grid-form">
          <label>Nombre<input name="name" value={v.name} onChange={set("name")} required maxLength={60} /></label>
          <label>Frase / descripcion<input name="tagline" value={v.tagline} onChange={set("tagline")} maxLength={90} /></label>
          <label>Direccion web (/m/...)<input name="slug" value={v.slug} onChange={set("slug")} required pattern="[a-z0-9\-]{3,40}" title="Solo letras minusculas, numeros y guiones (3 a 40)" /></label>
          <label>Direccion<input name="address" defaultValue={r.address} /></label>
          <label>Telefono<input name="phone" defaultValue={r.phone} /></label>
          <label>Instagram<input name="instagram" defaultValue={r.instagram} placeholder="@turestaurante" /></label>
        </div>
        <PhotoField name="logo_url" initial={r.logo_url} label="Logo (PNG/JPG; WebP no entra en el PDF)" onChange={(u) => setV((o) => ({ ...o, logo: u }))} />
        <h2>Plantilla</h2>
        <div className="choices" role="radiogroup" aria-label="Plantilla">
          {TEMPLATES.map((x) => (
            <label key={x.id} className="choice">
              <input type="radio" name="template" value={x.id} checked={v.template === x.id} onChange={() => setV((o) => ({ ...o, template: x.id }))} />
              <span className="swatch" style={{ background: `linear-gradient(135deg, ${x.paper} 0 30%, ${x.primary} 30% 65%, ${x.accent} 65%)` }} />
              <b>{x.name}</b><small>{x.description}</small>
            </label>
          ))}
        </div>
        <div className="grid-form">
          <label>Color principal<input type="color" name="primary" value={v.primary} onChange={set("primary")} /></label>
          <label>Color de acento<input type="color" name="accent" value={v.accent} onChange={set("accent")} /></label>
          <label>Tipografia
            <select name="font" value={v.font} onChange={set("font")}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          </label>
        </div>
        <div className="actions">
          <button type="button" className="btn ghost sm" onClick={() => setV((o) => ({ ...o, primary: tpl.primary, accent: tpl.accent, font: tpl.font }))}>Usar colores y tipografia sugeridos de {tpl.name}</button>
          <a className="btn ghost sm" href={`/m/${r.slug}`} target="_blank" rel="noopener">Ver carta publica (otra pestana)</a>
        </div>
      </ActionForm>
      <div className="preview-wrap">
        <h2 id="prev-h">Vista previa en vivo</h2>
        <p className="muted"><small>{real.length ? "Con tus productos reales." : "Con productos de ejemplo."} Se actualiza mientras editas; nada se publica hasta guardar.</small></p>
        <div className="preview" role="region" aria-labelledby="prev-h" tabIndex={0}><MenuView menu={preview} /></div>
      </div>
    </div>
  );
}
