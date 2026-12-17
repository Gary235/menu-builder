// Safe, idempotent migration runner. Opening the DB already adds tables/columns (and writes data/backups/menu-pre-media-*.db the first
// time); this also converts legacy single photos into the new responsive image set.
import fs from "node:fs";
import path from "node:path";
import { db, DATA_DIR } from "../lib/db.ts";
import { migrateLegacyPhotos } from "../lib/images.ts";

fs.mkdirSync(path.join(DATA_DIR, "backups"), { recursive: true });
const legacy = (db.prepare("SELECT COUNT(*) n FROM items WHERE photo_url LIKE '/uploads/%'").get() as { n: number }).n;
if (legacy > 0) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  db.prepare("VACUUM INTO ?").run(path.join(DATA_DIR, "backups", `menu-pre-photos-${stamp}.db`));
  console.log(`Backup written; converting ${legacy} legacy photo(s)...`);
}
console.log(`migrated legacy photos: ${await migrateLegacyPhotos()}`);
