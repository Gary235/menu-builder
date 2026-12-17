import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export const DATA_DIR = path.resolve(process.env.DATA_DIR || "./data");

const globalForDb = globalThis as unknown as { __db?: Database.Database };

function init(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(path.join(DATA_DIR, "menu.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  // Safety net: before the first media/nutrition migration touches an existing database, write a consistent copy.
  const hasItems = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='items'").get();
  if (hasItems && !(db.prepare("PRAGMA table_info(items)").all() as { name: string }[]).some((c) => c.name === "nutrition")) {
    try {
      fs.mkdirSync(path.join(DATA_DIR, "backups"), { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      db.prepare("VACUUM INTO ?").run(path.join(DATA_DIR, "backups", `menu-pre-media-${stamp}.db`));
    } catch (e) { console.error("backup before migration failed", e); throw e; }
  }
  db.exec(`
  CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    tagline TEXT NOT NULL DEFAULT '',
    logo_url TEXT NOT NULL DEFAULT '',
    template TEXT NOT NULL DEFAULT 'clasico',
    primary_color TEXT NOT NULL DEFAULT '#7a1f2b',
    accent_color TEXT NOT NULL DEFAULT '#c9a24b',
    font TEXT NOT NULL DEFAULT 'serif',
    currency TEXT NOT NULL DEFAULT 'ARS',
    address TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    instagram TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'food',
    position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL DEFAULT 0,
    photo_url TEXT NOT NULL DEFAULT '',
    available INTEGER NOT NULL DEFAULT 1,
    position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS price_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    category_id INTEGER,
    category_name TEXT NOT NULL DEFAULT '',
    old_price INTEGER,
    new_price INTEGER NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS item_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    file TEXT NOT NULL,
    alt TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_img_item ON item_images(item_id, position);
  CREATE INDEX IF NOT EXISTS idx_ph_rest ON price_history(restaurant_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_ph_item ON price_history(item_id);
  CREATE INDEX IF NOT EXISTS idx_items_cat ON items(category_id);
  CREATE INDEX IF NOT EXISTS idx_cats_rest ON categories(restaurant_id);
  `);
  // Safe, idempotent migrations
  const cols = (db.prepare("PRAGMA table_info(restaurants)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("qr_style")) db.exec("ALTER TABLE restaurants ADD COLUMN qr_style TEXT NOT NULL DEFAULT ''");
  const icols = (db.prepare("PRAGMA table_info(items)").all() as { name: string }[]).map((c) => c.name);
  for (const c of ["nutrition", "allergens", "diets"]) if (!icols.includes(c)) db.exec(`ALTER TABLE items ADD COLUMN ${c} TEXT NOT NULL DEFAULT ''`);
  // Font set was reduced to 5 families: map every saved value to the nearest remaining one.
  db.exec(`UPDATE restaurants SET font = CASE font
    WHEN 'playfair' THEN 'serif' WHEN 'lora' THEN 'serif' WHEN 'dmserif' THEN 'serif' WHEN 'inter' THEN 'sans' WHEN 'montserrat' THEN 'sans'
    WHEN 'courier' THEN 'mono' WHEN 'caveat' THEN 'script' WHEN 'bebas' THEN 'poster' ELSE font END
    WHERE font IN ('playfair','lora','dmserif','inter','montserrat','courier','caveat','bebas')`);
  // Backfill: every item without any history gets its current price as the initial data point.
  db.exec(`INSERT INTO price_history (restaurant_id,item_id,item_name,category_id,category_name,old_price,new_price,source,note)
    SELECT i.restaurant_id, i.id, i.name, i.category_id, c.name, NULL, i.price, 'initial', 'Precio inicial'
    FROM items i JOIN categories c ON c.id = i.category_id
    WHERE NOT EXISTS (SELECT 1 FROM price_history h WHERE h.item_id = i.id)`);
  return db;
}

export const db: Database.Database = globalForDb.__db ?? (globalForDb.__db = init());

export type Restaurant = {
  id: number; email: string; password_hash: string; name: string; slug: string;
  tagline: string; logo_url: string; template: string; primary_color: string;
  accent_color: string; font: string; currency: string; address: string;
  phone: string; instagram: string; qr_style: string;
};
export type Category = { id: number; restaurant_id: number; name: string; kind: string; position: number };
export type ItemImage = { id: number; item_id: number; file: string; alt: string; position: number; width: number; height: number };
export type Item = {
  id: number; restaurant_id: number; category_id: number; name: string; description: string;
  price: number; photo_url: string; available: number; position: number;
  nutrition: string; allergens: string; diets: string; images: ItemImage[];
};
export type MenuData = { restaurant: Restaurant; categories: (Category & { items: Item[] })[] };

export function getRestaurantBySlug(slug: string): Restaurant | undefined {
  return db.prepare("SELECT * FROM restaurants WHERE slug = ?").get(slug) as Restaurant | undefined;
}
export function getRestaurant(id: number): Restaurant | undefined {
  return db.prepare("SELECT * FROM restaurants WHERE id = ?").get(id) as Restaurant | undefined;
}

export function getMenu(restaurant: Restaurant): MenuData {
  const cats = db.prepare("SELECT * FROM categories WHERE restaurant_id = ? ORDER BY position, id").all(restaurant.id) as Category[];
  const items = db.prepare("SELECT * FROM items WHERE restaurant_id = ? ORDER BY position, id").all(restaurant.id) as Item[];
  const imgs = db.prepare("SELECT id,item_id,file,alt,position,width,height FROM item_images WHERE restaurant_id = ? ORDER BY position, id").all(restaurant.id) as ItemImage[];
  const byItem = new Map<number, ItemImage[]>();
  for (const im of imgs) { const a = byItem.get(im.item_id) ?? []; a.push(im); byItem.set(im.item_id, a); }
  for (const it of items) it.images = byItem.get(it.id) ?? [];
  return {
    restaurant,
    categories: cats.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) })),
  };
}

export function slugify(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "restaurante";
}

export function uniqueSlug(base: string): string {
  let slug = slugify(base), n = 1;
  while (db.prepare("SELECT 1 FROM restaurants WHERE slug = ?").get(slug)) slug = `${slugify(base)}-${++n}`;
  return slug;
}
