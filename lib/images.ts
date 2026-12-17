import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { db, DATA_DIR } from "./db.ts";

export const MAX_IMAGES = 4;
export const MAX_BYTES = 5 * 1024 * 1024;
export const ACCEPT = new Set(["image/jpeg", "image/png", "image/webp"]);
export class ImageError extends Error {}

/** magic-byte check: the first bytes must really be a JPEG, PNG or WebP */
export function sniff(buf: Buffer): "jpeg" | "png" | "webp" | null {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "webp";
  return null;
}

const dir = () => path.join(DATA_DIR, "uploads");
export const imageFiles = (id: string) => [`${id}-240.webp`, `${id}-800.webp`, `${id}-pdf.jpg`];

/** Validate (size, magic bytes, decodable, dimensions) and write 3 renditions: 240px square thumb, 800px wide, 300px square JPEG for PDF. */
export async function processImage(buf: Buffer): Promise<{ file: string; width: number; height: number }> {
  if (buf.length === 0) throw new ImageError("El archivo esta vacio.");
  if (buf.length > MAX_BYTES) throw new ImageError("La imagen pesa mas de 5 MB. Elegi una mas liviana.");
  if (!sniff(buf)) throw new ImageError("Solo se aceptan imagenes JPG, PNG o WebP validas.");
  let meta;
  try { meta = await sharp(buf, { limitInputPixels: 50_000_000 }).metadata(); } catch { throw new ImageError("No pudimos leer la imagen: el archivo esta danado."); }
  if (!meta.width || !meta.height) throw new ImageError("No pudimos leer la imagen.");
  if (meta.width < 100 || meta.height < 100) throw new ImageError("La imagen es muy chica (minimo 100 x 100 px).");
  if (meta.width > 9000 || meta.height > 9000) throw new ImageError("La imagen es demasiado grande (maximo 9000 px por lado).");
  fs.mkdirSync(dir(), { recursive: true });
  const id = crypto.randomBytes(12).toString("hex");
  const base = () => sharp(buf, { limitInputPixels: 50_000_000 }).rotate(); // rotate() applies EXIF orientation; metadata is stripped on output
  await base().resize(240, 240, { fit: "cover" }).webp({ quality: 74 }).toFile(path.join(dir(), `${id}-240.webp`));
  const big = await base().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(dir(), `${id}-800.webp`));
  await base().resize(300, 300, { fit: "cover" }).flatten({ background: "#ffffff" }).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(dir(), `${id}-pdf.jpg`));
  return { file: id, width: big.width, height: big.height };
}

export function removeImageFiles(id: string) {
  if (!/^[a-f0-9]{24}$/.test(id)) return;
  for (const f of imageFiles(id)) { try { fs.unlinkSync(path.join(dir(), f)); } catch { /* already gone */ } }
}

export function imageCount(itemId: number): number {
  return (db.prepare("SELECT COUNT(*) n FROM item_images WHERE item_id=?").get(itemId) as { n: number }).n;
}
export function addImageRow(restaurantId: number, itemId: number, file: string, width: number, height: number, alt = ""): number {
  const pos = (db.prepare("SELECT COALESCE(MAX(position),-1)+1 p FROM item_images WHERE item_id=?").get(itemId) as { p: number }).p;
  return Number(db.prepare("INSERT INTO item_images (restaurant_id,item_id,file,alt,position,width,height) VALUES (?,?,?,?,?,?,?)").run(restaurantId, itemId, file, alt.slice(0, 140), pos, width, height).lastInsertRowid);
}
export function renumber(itemId: number, orderedIds: number[]) {
  const up = db.prepare("UPDATE item_images SET position=? WHERE id=? AND item_id=?");
  db.transaction(() => orderedIds.forEach((id, p) => up.run(p, id, itemId)))();
}

/** One-off, idempotent: convert legacy single photos (items.photo_url pointing to an upload) into the new multi-image rows. */
export async function migrateLegacyPhotos(): Promise<number> {
  const rows = db.prepare("SELECT id, restaurant_id, name, photo_url FROM items WHERE photo_url LIKE '/uploads/%'").all() as { id: number; restaurant_id: number; name: string; photo_url: string }[];
  let n = 0;
  for (const r of rows) {
    const m = /^\/uploads\/([a-f0-9]{24}\.(?:jpg|png|webp))$/.exec(r.photo_url);
    if (!m) continue;
    try {
      const buf = fs.readFileSync(path.join(dir(), m[1]));
      const out = await processImage(buf);
      addImageRow(r.restaurant_id, r.id, out.file, out.width, out.height, "");
      db.prepare("UPDATE items SET photo_url='' WHERE id=?").run(r.id);
      n++;
    } catch (e) { console.error(`legacy photo of item ${r.id} skipped:`, (e as Error).message); }
  }
  return n;
}
