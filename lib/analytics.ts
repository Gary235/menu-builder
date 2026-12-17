import type { HistoryRow } from "./history.ts";

export const ts = (s: string) => Date.parse(s.includes("T") ? s : s.replace(" ", "T") + "Z");
export type Pt = [number, number]; // [timestamp ms, value]
const DAY = 86400000;

export type ItemInfo = { id: number; name: string; category_id: number; category: string };

/** price of one item at time t (null before its first record) */
export function makePriceAt(rows: HistoryRow[]) {
  const by = new Map<number, { t: number; p: number }[]>();
  for (const r of rows) { const a = by.get(r.item_id) ?? []; a.push({ t: ts(r.created_at), p: r.new_price }); by.set(r.item_id, a); }
  for (const a of by.values()) a.sort((x, y) => x.t - y.t);
  return (itemId: number, t: number): number | null => {
    const a = by.get(itemId); if (!a) return null;
    let v: number | null = null;
    for (const e of a) { if (e.t <= t) v = e.p; else break; }
    return v;
  };
}

/**
 * Cumulative % change of a basket of items: sum(price_t) / sum(price_at_start) - 1, over items that already had a price at
 * `from`. (Price-weighted: an expensive dish moves the index more than a cheap one.)
 */
export function cumulativeIndex(rows: HistoryRow[], itemIds: number[], from: number, to: number): Pt[] {
  const priceAt = makePriceAt(rows);
  const base = itemIds.map((id) => [id, priceAt(id, from)] as const).filter(([, p]) => p !== null && p > 0) as [number, number][];
  if (!base.length) return [];
  const baseSum = base.reduce((a, [, p]) => a + p, 0);
  const set = new Set(base.map(([id]) => id));
  const times = new Set<number>([from, to]);
  for (const r of rows) { const t = ts(r.created_at); if (set.has(r.item_id) && t > from && t < to) times.add(t); }
  return [...times].sort((a, b) => a - b).map((t) => [t, (base.reduce((a, [id]) => a + (priceAt(id, t) ?? 0), 0) / baseSum - 1) * 100] as Pt);
}

/** Reference index: compound monthly % (e.g. inflation) starting at 0 on `from`. */
export function referenceIndex(monthlyPct: number, from: number, to: number): Pt[] {
  const pts: Pt[] = [];
  const steps = Math.max(2, Math.min(24, Math.round((to - from) / (30 * DAY))));
  for (let i = 0; i <= steps; i++) { const t = from + ((to - from) * i) / steps; pts.push([t, ((1 + monthlyPct / 100) ** ((t - from) / (30.4375 * DAY)) - 1) * 100]); }
  return pts;
}

export function itemPriceSeries(rows: HistoryRow[], itemId: number, from: number, to: number): Pt[] {
  const priceAt = makePriceAt(rows);
  const first = priceAt(itemId, from);
  const pts: Pt[] = []; if (first !== null) pts.push([from, first]);
  for (const r of rows) { const t = ts(r.created_at); if (r.item_id === itemId && t > from && t <= to) pts.push([t, r.new_price]); }
  if (!pts.length) return [];
  const last = pts[pts.length - 1]; if (last[0] < to) pts.push([to, last[1]]);
  return pts;
}

export type Mover = { id: number; name: string; category: string; from: number; to: number; pct: number };
export function biggestMovers(rows: HistoryRow[], items: ItemInfo[], from: number, to: number): Mover[] {
  const priceAt = makePriceAt(rows);
  const out: Mover[] = [];
  for (const it of items) {
    const a = priceAt(it.id, from), b = priceAt(it.id, to);
    if (a && b && a !== b) out.push({ id: it.id, name: it.name, category: it.category, from: a, to: b, pct: (b / a - 1) * 100 });
  }
  return out.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
}

/** Changes that are real price moves (the initial data point is not a change). */
export const realChanges = (rows: HistoryRow[]) => rows.filter((r) => r.old_price !== null && r.old_price !== r.new_price);
export const pctChange = (r: HistoryRow) => (r.old_price ? (r.new_price / r.old_price - 1) * 100 : 0);
