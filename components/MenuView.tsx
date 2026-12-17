import type { MenuData } from "@/lib/db";
import { formatPrice } from "@/lib/pricing";
import { fontById, templateById, FAMILY_FILES } from "@/lib/templates";
import { contrast, readableOn } from "@/lib/color";
import { ALLERGENS, ALLERGEN_IDS, DIETS, DIET_IDS, DISCLAIMER, NUTRIENTS, fmtNum, hasNutrition, parseList, parseNutrition } from "@/lib/nutrition";
import type { Item } from "@/lib/db";
import ItemSheet from "./ItemSheet";

const Tags = ({ al, di, names }: { al: string[]; di: string[]; names?: boolean }) =>
  al.length || di.length ? (
    <span className="m-tags">
      {di.map((id) => { const d = DIETS.find((x) => x.id === id)!; return <span key={id} className="tag diet" title={d.label}><span aria-hidden="true">{d.code}</span><span className="sr">{d.label}</span>{names && <span className="tn"> {d.label}</span>}</span>; })}
      {al.map((id) => { const a = ALLERGENS.find((x) => x.id === id)!; return <span key={id} className="tag all" title={`Contiene ${a.label.toLowerCase()}`}><span aria-hidden="true">{a.code}</span><span className="sr">Contiene {a.label}</span>{names && <span className="tn"> {a.label}</span>}</span>; })}
    </span>
  ) : null;

function Detail({ i, currency }: { i: Item; currency: string }) {
  const n = parseNutrition(i.nutrition), al = parseList(i.allergens, ALLERGEN_IDS), di = parseList(i.diets, DIET_IDS);
  return (
    <>
      <h2 className="sheet-t">{i.name}</h2>
      <p className="sheet-p">{i.available ? formatPrice(i.price, currency) : "Agotado"}</p>
      {i.images.length > 0 && (
        <div className="gallery" tabIndex={0} role="group" aria-label={`Fotos de ${i.name}`}>
          {i.images.map((im) => <img key={im.id} src={`/uploads/${im.file}-800.webp`} alt={im.alt || i.name} width={im.width || 800} height={im.height || 600} loading="lazy" decoding="async" />)}
        </div>
      )}
      {i.description && <p>{i.description}</p>}
      <Tags al={al} di={di} names />
      {hasNutrition(n) && (
        <table className="nutri-t">
          <caption>Informacion nutricional{n.serving ? ` por porcion (${n.serving})` : ""}</caption>
          <tbody>{NUTRIENTS.filter((k) => n[k.key] !== undefined).map((k) => <tr key={k.key}><th scope="row">{k.label}</th><td>{fmtNum(n[k.key]!)} {k.unit}</td></tr>)}</tbody>
        </table>
      )}
      <p className="disc">{DISCLAIMER}</p>
    </>
  );
}

export default function MenuView({ menu }: { menu: MenuData }) {
  const r = menu.restaurant;
  const cats = menu.categories.filter((c) => c.items.length > 0);
  const t = templateById(r.template);
  const on = (bg: string) => (contrast("#ffffff", bg) >= contrast("#111111", bg) ? "#ffffff" : "#111111");
  // --pr/--ac: brand colours nudged until they are legible on this template's paper; --on-*: text colour for filled brand blocks
  const style = {
    "--primary": r.primary_color, "--accent": r.accent_color, "--font": fontById(r.font).css, "--font-head": fontById(r.font).headCss, "--paper": t.paper,
    "--pr": readableOn(r.primary_color, t.paper, 4.5), "--ac": readableOn(r.accent_color, t.paper, t.dark ? 4.5 : 3),
    "--on-primary": on(r.primary_color), "--on-accent": on(r.accent_color),
  } as React.CSSProperties;
  const usedIds = new Set(cats.flatMap((c) => c.items.flatMap((i) => [...parseList(i.allergens, ALLERGEN_IDS), ...parseList(i.diets, DIET_IDS)])));
  const usedCodes = [...DIETS, ...ALLERGENS].filter((x) => usedIds.has(x.id));
  const ig = r.instagram.replace(/^@/, "");
  return (
    <div className={`menu t-${r.template}`} data-font={r.font} style={style}>
      {/* fonts are self-hosted (/fonts); preload only the families this menu uses */}
      {[...new Set([fontById(r.font).head, fontById(r.font).body])].flatMap((fam) => FAMILY_FILES[fam].slice(0, 1).map((file) => (
        <link key={file} rel="preload" as="font" type="font/woff2" href={`/fonts/${file}`} crossOrigin="anonymous" />
      )))}
      <header className="m-head">
        {r.logo_url && <img className="m-logo" src={r.logo_url} alt={`Logo de ${r.name}`} width={84} height={84} />}
        <h1>{r.name}</h1>
        {r.tagline && <p className="m-tag">{r.tagline}</p>}
      </header>
      {cats.length > 1 && (
        <nav className="m-nav" aria-label="Categorias">
          {cats.map((c) => <a key={c.id} href={`#c${c.id}`}>{c.name}</a>)}
        </nav>
      )}
      <main id="main" className="m-body">
        {cats.map((c) => (
          <section key={c.id} id={`c${c.id}`} className="m-cat">
            <h2>{c.name}</h2>
            <ul>
              {c.items.map((i) => (
                <li key={i.id} className={i.available ? "" : "soldout"}>
                  {i.images[0] ? (
                    <img className="m-photo" src={`/uploads/${i.images[0].file}-240.webp`} srcSet={`/uploads/${i.images[0].file}-240.webp 240w, /uploads/${i.images[0].file}-800.webp 800w`} sizes="84px" alt={i.images[0].alt || i.name} loading="lazy" decoding="async" width={84} height={84} />
                  ) : i.photo_url ? <img className="m-photo" src={i.photo_url} alt={i.name} loading="lazy" decoding="async" width={84} height={84} /> : null}
                  <div className="m-info">
                    <div className="m-row">
                      {i.images.length || hasNutrition(parseNutrition(i.nutrition)) || i.allergens || i.diets
                        ? <ItemSheet label={i.name}><Detail i={i} currency={r.currency} /></ItemSheet>
                        : <span className="m-name">{i.name}</span>}
                      <span className="m-dots" aria-hidden />
                      <span className="m-price">{i.available ? formatPrice(i.price, r.currency) : "Agotado"}</span>
                    </div>
                    {i.description && <p className="m-desc">{i.description}</p>}
                    <Tags al={parseList(i.allergens, ALLERGEN_IDS)} di={parseList(i.diets, DIET_IDS)} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {cats.length === 0 && <p className="m-empty">Pronto vamos a cargar la carta.</p>}
      </main>
      {usedCodes.length > 0 && (
        <aside className="m-legend" aria-label="Referencias de alergenos">
          <p><b>Referencias:</b> {usedCodes.map((c) => <span key={c.code}><b>{c.code}</b> {c.label}{" "}</span>)}</p>
          <p>{DISCLAIMER}</p>
        </aside>
      )}
      <footer className="m-foot">
        {r.address && <p>{r.address}</p>}
        {r.phone && <p><a href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}>{r.phone}</a></p>}
        {ig && <p><a href={`https://instagram.com/${ig}`} rel="noopener">@{ig}</a></p>}
      </footer>
    </div>
  );
}
