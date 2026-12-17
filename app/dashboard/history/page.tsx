import { requireRestaurant } from "@/lib/auth";
import { getMenu } from "@/lib/db";
import { getHistory } from "@/lib/history";
import { biggestMovers, cumulativeIndex, itemPriceSeries, pctChange, realChanges, referenceIndex, ts } from "@/lib/analytics";
import { formatPrice } from "@/lib/pricing";
import LineChart, { PALETTE, type Series } from "@/components/LineChart";

export const metadata = { title: "Historial de precios" };
const DAY = 86400000;
const dt = (t: number) => new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }).format(t);
const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1).replace(".", ",")}%`;
const RANGES: [string, string][] = [["30", "30 dias"], ["90", "90 dias"], ["180", "6 meses"], ["365", "1 ano"], ["all", "Todo"]];

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const r = await requireRestaurant();
  const sp = await searchParams;
  const menu = getMenu(r);
  const rows = getHistory(r.id);
  const items = menu.categories.flatMap((c) => c.items.map((i) => ({ id: i.id, name: i.name, category_id: c.id, category: c.name })));
  const changes = realChanges(rows);

  if (!rows.length || !items.length) {
    return <div className="stack"><h1>Historial de precios</h1><div className="card empty"><h2>Todavia no hay precios para analizar</h2><p>Cuando cargues productos y cambies precios (a mano o en bloque) vas a ver aca como evolucionan.</p></div></div>;
  }

  const to = Date.now();
  const earliest = Math.min(...rows.map((x) => ts(x.created_at)));
  const range = RANGES.some(([k]) => k === sp.range) ? sp.range! : "180";
  const catId = Number(sp.cat) || 0;
  const ref = sp.ref !== undefined && sp.ref !== "" && Number.isFinite(Number(sp.ref.replace(",", "."))) ? Number(sp.ref.replace(",", ".")) : null;
  const scoped = catId ? items.filter((i) => i.category_id === catId) : items;
  // start of the window: the chosen range, but never before the scoped products had a price at all
  const firstOf = (id: number) => Math.min(...rows.filter((x) => x.item_id === id).map((x) => ts(x.created_at)));
  const firstTs = scoped.length ? Math.min(...scoped.map((i) => firstOf(i.id))) : earliest;
  const from = Math.max(firstTs, earliest, range === "all" ? earliest : to - Number(range) * DAY);

  const movers = biggestMovers(rows, scoped, from, to);
  const itemId = Number(sp.item) || movers[0]?.id || scoped[0]?.id || items[0].id;
  const total = cumulativeIndex(rows, scoped.map((i) => i.id), from, to);

  const series: Series[] = [{ name: catId ? "Categoria seleccionada" : "Toda la carta", ...PALETTE[0], pts: total }];
  if (!catId) menu.categories.filter((c) => c.items.length).slice(0, 4).forEach((c, i) => series.push({ name: c.name, ...PALETTE[i + 1], pts: cumulativeIndex(rows, c.items.map((x) => x.id), from, to) }));
  if (ref !== null) series.push({ name: `Referencia ${pct(ref)} mensual`, ...PALETTE[5], pts: referenceIndex(ref, from, to) });
  const shown = series.filter((s) => s.pts.length);

  const itemName = items.find((i) => i.id === itemId)?.name ?? "";
  const itemPts = itemPriceSeries(rows, itemId, from, to);
  const last = total.length ? total[total.length - 1][1] : 0;
  const inRange = changes.filter((c) => ts(c.created_at) >= from && scoped.some((i) => i.id === c.item_id));
  const log = [...inRange].reverse().slice(0, 40);
  const up = movers.filter((m) => m.pct > 0), down = movers.filter((m) => m.pct < 0);

  return (
    <div className="stack">
      <h1>Historial de precios</h1>
      <form className="card filters" method="get" aria-label="Filtros del historial">
        <label>Periodo<select name="range" defaultValue={range}>{RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Categoria<select name="cat" defaultValue={String(catId)}><option value="0">Toda la carta</option>{menu.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Producto (grafico de precio)<select name="item" defaultValue={String(itemId)}>{menu.categories.map((c) => <optgroup key={c.id} label={c.name}>{c.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>)}</select></label>
        <label>Indice de referencia (% mensual, opcional)<input name="ref" inputMode="decimal" defaultValue={sp.ref ?? ""} placeholder="ej. 4 (inflacion)" /></label>
        <button className="btn primary">Actualizar vista</button>
      </form>

      <div className="kpis">
        <div className="kpi"><b className={last > 0 ? "up" : last < 0 ? "down" : ""}>{pct(last)}</b><span>Variacion acumulada</span></div>
        <div className="kpi"><b>{inRange.length}</b><span>Cambios de precio</span></div>
        <div className="kpi"><b>{up.length} / {down.length}</b><span>Subieron / bajaron</span></div>
        <div className="kpi"><b>{changes.length ? dt(ts(changes[changes.length - 1].created_at)) : "-"}</b><span>Ultimo cambio</span></div>
      </div>
      {ref !== null && total.length > 0 && <p className="notice" role="status">Tus precios acumulan <b>{pct(last)}</b> en el periodo; el indice de referencia ({pct(ref)} mensual) acumularia <b>{pct(referenceIndex(ref, from, to).at(-1)![1])}</b>. {last < referenceIndex(ref, from, to).at(-1)![1] ? "Estas por debajo de la referencia: tus precios perdieron poder frente a ese indice." : "Estas por encima o igual a la referencia."}</p>}

      <section className="card" aria-labelledby="h-cum"><h2 id="h-cum">Variacion acumulada (%)</h2>
        <p className="muted"><small>Cuanto subio (o bajo) el precio de la carta desde {dt(from)}. Promedio ponderado por precio de los productos que ya existian al inicio.</small></p>
        <LineChart id="cum" title="Variacion acumulada de precios" series={shown} yFmt={(v) => { const t = Math.abs(v) < 10 ? v.toFixed(1) : v.toFixed(0); return t === "-0.0" || t === "-0" ? t.slice(1) : t; }} ySuffix="%" /></section>

      <section className="card" aria-labelledby="h-item"><h2 id="h-item">Precio de un producto: {itemName}</h2>
        <LineChart id="item" title={`Precio de ${itemName}`} series={[{ name: itemName, ...PALETTE[0], pts: itemPts }]} yFmt={(v) => formatPrice(Math.round(v), r.currency)} /></section>

      <section className="card" aria-labelledby="h-mov"><h2 id="h-mov">Mayores movimientos</h2>
        {movers.length === 0 ? <p className="muted">No hubo cambios de precio en este periodo.</p> : (
          <div className="table-wrap"><table className="table"><caption className="muted" style={{ textAlign: "left" }}>Los 8 productos que mas variaron desde {dt(from)}</caption>
            <thead><tr><th>Producto</th><th className="num">Antes</th><th className="num">Ahora</th><th className="num">Variacion</th></tr></thead>
            <tbody>{movers.slice(0, 8).map((m) => <tr key={m.id}><td>{m.name}<br /><small>{m.category}</small></td><td className="num">{formatPrice(m.from, r.currency)}</td><td className="num">{formatPrice(m.to, r.currency)}</td><td className={`num ${m.pct > 0 ? "up" : "down"}`}>{pct(m.pct)}</td></tr>)}</tbody></table></div>
        )}</section>

      <section className="card" aria-labelledby="h-log"><h2 id="h-log">Registro de cambios</h2>
        {log.length === 0 ? <p className="muted">Todavia no hay cambios en este periodo. Probalo desde la pestana Precios.</p> : (
          <ol className="changelog">{log.map((c) => (
            <li key={c.id}>
              <span><time dateTime={c.created_at}>{dt(ts(c.created_at))}</time></span>
              <span><b>{c.item_name}</b> <small>{c.category_name}</small></span>
              <span className={pctChange(c) > 0 ? "up" : "down"}>{formatPrice(c.old_price!, r.currency)} &rarr; {formatPrice(c.new_price, r.currency)} ({pct(pctChange(c))})</span>
              <small><span className={`stamp ${c.source === "bulk" ? "green" : "mustard"}`}>{c.source === "bulk" ? "Masivo" : "Manual"}</span> {c.note}</small>
            </li>))}</ol>
        )}</section>
    </div>
  );
}
