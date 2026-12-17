import { requireRestaurant } from "@/lib/auth";
import { getMenu } from "@/lib/db";
import { addCategory, addItem, deleteCategory, deleteItem, moveCategory, updateCategory, updateItem } from "@/app/actions";
import StockToggle from "@/components/StockToggle";
import ImageManager from "@/components/ImageManager";
import NutritionFields from "@/components/NutritionFields";
import ActionForm from "@/components/ActionForm";
import Odo from "@/components/Odo";

export const metadata = { title: "Editor de carta" };

const Kind = ({ v }: { v?: string }) => (
  <select name="kind" defaultValue={v ?? "food"} aria-label="Tipo de categoria">
    <option value="food">Comida</option><option value="drink">Bebida</option><option value="other">Otro</option>
  </select>
);

export default async function Editor({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const r = await requireRestaurant();
  const sp = await searchParams;
  const menu = getMenu(r);
  return (
    <div className="stack">
      <h1 id="page-title" tabIndex={-1}>Tu carta</h1>
      {sp.welcome && (
        <div className="notice ok" role="status">
          Tu carta ya esta online en <a href={`/m/${r.slug}`} target="_blank" rel="noopener"><b>/m/{r.slug}</b></a>. Edita los precios, ajusta tu diseno y descarga el QR en la pestana &ldquo;QR y PDF&rdquo;.
        </div>
      )}
      {menu.categories.length === 0 && (
        <div className="card empty"><h2>Todavia no hay categorias</h2><p>Empeza creando la primera abajo (por ejemplo &ldquo;Entradas&rdquo;) y despues agrega sus productos.</p></div>
      )}
      {menu.categories.map((c, ci) => (
        <section key={c.id} className="card cat-card" aria-labelledby={`cat-${c.id}`}>
          <div className="tape" aria-hidden="true"><span>Comanda <b>N&deg; {String(ci + 1).padStart(2, "0")}</b></span><span>{c.items.length} {c.items.length === 1 ? "plato" : "platos"}</span></div>
          <div className="cat-head">
            <ActionForm action={updateCategory} className="inline-form" label="Guardar" ariaLabel={`Guardar categoria ${c.name}`}>
              <input type="hidden" name="id" value={c.id} />
              <input id={`cat-${c.id}`} name="name" defaultValue={c.name} aria-label="Nombre de la categoria" className="cat-name" maxLength={60} required />
              <Kind v={c.kind} />
            </ActionForm>
            <div className="inline">
              <ActionForm action={moveCategory} label="↑" btnClass="btn ghost sm" ariaLabel={`Subir la categoria ${c.name}`} pendingLabel="…" disabled={ci === 0}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="dir" value="up" /></ActionForm>
              <ActionForm action={moveCategory} label="↓" btnClass="btn ghost sm" ariaLabel={`Bajar la categoria ${c.name}`} pendingLabel="…" disabled={ci === menu.categories.length - 1}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="dir" value="down" /></ActionForm>
              <ActionForm action={deleteCategory} label="Eliminar" pendingLabel="Eliminando..." btnClass="btn danger sm" ariaLabel={`Eliminar la categoria ${c.name}`}
                confirm={`Eliminar la categoria "${c.name}" y sus ${c.items.length} productos? Esto no se puede deshacer.`} focusAfter="page-title">
                <input type="hidden" name="id" value={c.id} />
              </ActionForm>
            </div>
          </div>
          {c.items.length === 0 && <p className="muted empty-line">Esta categoria no tiene productos y por ahora no aparece en la carta publica. Agrega el primero.</p>}
          <ul className="items">
            {c.items.map((i) => (
              <li key={i.id} className={i.available ? "" : "dim"}>
                <details>
                  <summary aria-label={`${i.name}, ${i.available ? "disponible" : "agotado"}. Editar`}>
                    <span className="n">{i.name}</span>
                    <Odo value={i.price} />
                  </summary>
                  <ActionForm action={updateItem} className="stack edit" label="Guardar cambios" btnClass="btn primary sm" ariaLabel={`Guardar ${i.name}`}>
                    <input type="hidden" name="id" value={i.id} />
                    <div className="grid-form">
                      <label>Nombre<input name="name" defaultValue={i.name} required maxLength={80} /></label>
                      <label>Precio (ARS)<input name="price" inputMode="numeric" defaultValue={i.price} required /></label>
                    </div>
                    <label>Descripcion<textarea name="description" defaultValue={i.description} rows={2} maxLength={300} /></label>
                  </ActionForm>
                  <details className="more">
                    <summary>Imagenes y nutricion <small>{i.images.length ? `${i.images.length} img` : "sin imagenes"}{i.nutrition || i.allergens || i.diets ? " · con datos" : ""}</small></summary>
                    <ImageManager itemId={i.id} itemName={i.name} images={i.images.map((x) => ({ id: x.id, file: x.file, alt: x.alt }))} limit={4} />
                    <NutritionFields itemId={i.id} name={i.name} nutrition={i.nutrition} allergens={i.allergens} diets={i.diets} />
                  </details>
                  <ActionForm action={deleteItem} label="Eliminar producto" pendingLabel="Eliminando..." btnClass="btn danger sm" confirm={`Eliminar "${i.name}"? Esto no se puede deshacer.`} focusAfter={`cat-${c.id}`}>
                    <input type="hidden" name="id" value={i.id} />
                  </ActionForm>
                </details>
                <StockToggle id={i.id} name={i.name} available={!!i.available} />
              </li>
            ))}
          </ul>
          <details className="add">
            <summary className="btn ghost sm">+ Agregar producto a {c.name}</summary>
            <ActionForm action={addItem} className="stack edit" label="Agregar" btnClass="btn primary sm" reset closeDetails>
              <input type="hidden" name="category_id" value={c.id} />
              <div className="grid-form">
                <label>Nombre<input name="name" required maxLength={80} /></label>
                <label>Precio (ARS)<input name="price" inputMode="numeric" required /></label>
              </div>
              <label>Descripcion<textarea name="description" rows={2} maxLength={300} /></label>
            <p className="muted"><small>Despues de agregarlo podes cargar imagenes y datos nutricionales desde &ldquo;Imagenes y nutricion&rdquo;.</small></p>
            </ActionForm>
          </details>
        </section>
      ))}
      <ActionForm action={addCategory} className="card inline-form" label="Agregar categoria" btnClass="btn primary" reset>
        <input name="name" placeholder="Nueva categoria (ej. Postres)" required aria-label="Nueva categoria" maxLength={60} />
        <Kind />
      </ActionForm>
    </div>
  );
}
