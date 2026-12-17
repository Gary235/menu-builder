import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-hist-"));
process.env.DATA_DIR = dir;

test("migration backfills current prices as the initial data point and is idempotent", async () => {
  // Build a pre-history database (old schema, no price_history / qr_style).
  const old = new Database(path.join(dir, "menu.db"));
  old.exec(`CREATE TABLE restaurants (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
    tagline TEXT NOT NULL DEFAULT '', logo_url TEXT NOT NULL DEFAULT '', template TEXT NOT NULL DEFAULT 'clasico', primary_color TEXT NOT NULL DEFAULT '#7a1f2b', accent_color TEXT NOT NULL DEFAULT '#c9a24b',
    font TEXT NOT NULL DEFAULT 'serif', currency TEXT NOT NULL DEFAULT 'ARS', address TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, restaurant_id INTEGER NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'food', position INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, restaurant_id INTEGER NOT NULL, category_id INTEGER NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL DEFAULT 0, photo_url TEXT NOT NULL DEFAULT '', available INTEGER NOT NULL DEFAULT 1, position INTEGER NOT NULL DEFAULT 0);
  INSERT INTO restaurants (email,password_hash,name,slug) VALUES ('a@b.c','x','R','r');
  INSERT INTO categories (restaurant_id,name) VALUES (1,'Bebidas');
  INSERT INTO items (restaurant_id,category_id,name,price) VALUES (1,1,'Agua',2600),(1,1,'Vino',19800);`);
  old.close();

  const { db } = await import("../lib/db.ts");
  const rows = db.prepare("SELECT item_name, old_price, new_price, source FROM price_history ORDER BY item_id").all() as { item_name: string; old_price: number | null; new_price: number; source: string }[];
  assert.deepEqual(rows.map((r) => [r.item_name, r.old_price, r.new_price, r.source]), [["Agua", null, 2600, "initial"], ["Vino", null, 19800, "initial"]]);
  const backups = fs.readdirSync(path.join(dir, "backups"));
  assert.ok(backups.some((f) => /^menu-pre-media-.*\.db$/.test(f)), "a backup is written before the media migration");
  const bk = new Database(path.join(dir, "backups", backups[0]), { readonly: true });
  assert.equal((bk.prepare("SELECT COUNT(*) n FROM items").get() as { n: number }).n, 2, "backup contains the original data"); bk.close();
  assert.ok((db.prepare("PRAGMA table_info(items)").all() as { name: string }[]).some((c) => c.name === "nutrition" || c.name === "diets"));
  assert.ok((db.prepare("PRAGMA table_info(restaurants)").all() as { name: string }[]).some((c) => c.name === "qr_style"));
});

test("recordPrice stores old/new/source/note and analytics reflect it", async () => {
  const { db } = await import("../lib/db.ts");
  const { recordPrice, getHistory } = await import("../lib/history.ts");
  const { cumulativeIndex, biggestMovers, itemPriceSeries, realChanges, referenceIndex, pctChange } = await import("../lib/analytics.ts");
  const day = 86400000, now = Date.now();
  const at = (d: number) => new Date(now - d * day).toISOString().replace("T", " ").slice(0, 19);
  db.prepare("DELETE FROM price_history").run();
  const ins = db.prepare("INSERT INTO price_history (restaurant_id,item_id,item_name,category_id,category_name,old_price,new_price,source,note,created_at) VALUES (1,?,?,1,'Bebidas',?,?,?,?,?)");
  ins.run(1, "Agua", null, 1000, "initial", "Precio inicial", at(100));
  ins.run(2, "Vino", null, 4000, "initial", "Precio inicial", at(100));
  ins.run(1, "Agua", 1000, 1100, "bulk", "Ajuste masivo +10%", at(50));
  ins.run(2, "Vino", 4000, 4400, "bulk", "Ajuste masivo +10%", at(50));
  ins.run(2, "Vino", 4400, 5000, "manual", "Edicion manual", at(10));
  recordPrice(1, 1, 1100, 1200, "manual", "Edicion manual"); // now

  const rows = getHistory(1);
  assert.equal(rows.length, 6);
  const last = rows[rows.length - 1];
  assert.deepEqual([last.old_price, last.new_price, last.source, last.note], [1100, 1200, "manual", "Edicion manual"]);
  assert.equal(realChanges(rows).length, 4);
  assert.ok(Math.abs(pctChange(rows[2]) - 10) < 1e-9);

  const from = now - 100 * day, to = now + 1000;
  const idx = cumulativeIndex(rows, [1, 2], from, to);
  assert.equal(idx[0][1], 0);
  // (1200 + 5000) / (1000 + 4000) - 1 = 24%
  assert.ok(Math.abs(idx[idx.length - 1][1] - 24) < 1e-9, String(idx[idx.length - 1][1]));
  const movers = biggestMovers(rows, [{ id: 1, name: "Agua", category_id: 1, category: "Bebidas" }, { id: 2, name: "Vino", category_id: 1, category: "Bebidas" }], from, to);
  assert.equal(movers[0].name, "Vino"); assert.ok(Math.abs(movers[0].pct - 25) < 1e-9); assert.ok(Math.abs(movers[1].pct - 20) < 1e-9);
});

test("reference index compounds monthly", async () => {
  const { referenceIndex } = await import("../lib/analytics.ts");
  const from = Date.now() - 30.4375 * 86400000 * 3, to = Date.now();
  const pts = referenceIndex(4, from, to);
  assert.equal(pts[0][1], 0);
  assert.ok(Math.abs(pts[pts.length - 1][1] - ((1.04 ** 3 - 1) * 100)) < 1e-6);
});
