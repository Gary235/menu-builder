import { db } from "./db.ts";

export type PriceSource = "initial" | "manual" | "bulk";

/** Record one price point. Call after the item row has its final name/category. */
export function recordPrice(restaurantId: number, itemId: number, oldPrice: number | null, newPrice: number, source: PriceSource, note = "") {
  const it = db.prepare("SELECT i.name, i.category_id, c.name cat FROM items i JOIN categories c ON c.id=i.category_id WHERE i.id=?").get(itemId) as
    { name: string; category_id: number; cat: string } | undefined;
  if (!it) return;
  db.prepare(`INSERT INTO price_history (restaurant_id,item_id,item_name,category_id,category_name,old_price,new_price,source,note)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(restaurantId, itemId, it.name, it.category_id, it.cat, oldPrice, newPrice, source, note);
}

export type HistoryRow = {
  id: number; item_id: number; item_name: string; category_id: number | null; category_name: string;
  old_price: number | null; new_price: number; source: PriceSource; note: string; created_at: string;
};

export function getHistory(restaurantId: number): HistoryRow[] {
  return db.prepare("SELECT id,item_id,item_name,category_id,category_name,old_price,new_price,source,note,created_at FROM price_history WHERE restaurant_id=? ORDER BY created_at, id")
    .all(restaurantId) as HistoryRow[];
}
