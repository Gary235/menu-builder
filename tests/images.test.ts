import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-img-"));
process.env.DATA_DIR = dir;
const { processImage, ImageError, sniff, removeImageFiles, MAX_BYTES, addImageRow, imageCount, MAX_IMAGES } = await import("../lib/images.ts");
const { db } = await import("../lib/db.ts");
const { placeholderSvg } = await import("../lib/placeholder.ts");

const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#c4301c" } }).png().toBuffer();

test("a valid image is resized into three renditions (thumb 240 square, 800 wide, pdf jpeg)", async () => {
  const out = await processImage(await png(2000, 1500));
  assert.match(out.file, /^[a-f0-9]{24}$/);
  const t = await sharp(path.join(dir, "uploads", `${out.file}-240.webp`)).metadata();
  const m = await sharp(path.join(dir, "uploads", `${out.file}-800.webp`)).metadata();
  const p = await sharp(path.join(dir, "uploads", `${out.file}-pdf.jpg`)).metadata();
  assert.deepEqual([t.width, t.height, t.format], [240, 240, "webp"]);
  assert.deepEqual([m.width, m.height, m.format], [800, 600, "webp"]);
  assert.deepEqual([p.width, p.height, p.format], [300, 300, "jpeg"]);
  assert.ok(fs.statSync(path.join(dir, "uploads", `${out.file}-800.webp`)).size < 60_000, "800px rendition should be light");
  removeImageFiles(out.file);
  assert.ok(!fs.existsSync(path.join(dir, "uploads", `${out.file}-240.webp`)));
});

test("small images are not enlarged", async () => {
  const out = await processImage(await png(500, 300));
  assert.equal((await sharp(path.join(dir, "uploads", `${out.file}-800.webp`)).metadata()).width, 500);
});

test("validation: magic bytes, size, decodability, dimensions", async () => {
  await assert.rejects(processImage(Buffer.from("this is not an image at all")), (e: Error) => e instanceof ImageError && /JPG, PNG o WebP/.test(e.message));
  await assert.rejects(processImage(Buffer.alloc(0)), ImageError);
  await assert.rejects(processImage(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("garbage")])), (e: Error) => /danado/.test(e.message));
  await assert.rejects(processImage(await png(40, 40)), (e: Error) => /muy chica/.test(e.message));
  await assert.rejects(processImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(MAX_BYTES + 10)])), (e: Error) => /5 MB/.test(e.message));
  assert.equal(sniff(await png(10, 10)), "png"); assert.equal(sniff(Buffer.from("GIF89a....")), null);
});

test("an SVG disguised as a PNG is rejected (only raster magic bytes pass)", async () => {
  await assert.rejects(processImage(Buffer.from(placeholderSvg("grill"))), ImageError);
});

test("per-item image limit and ordering helpers", async () => {
  db.prepare("INSERT INTO restaurants (email,password_hash,name,slug) VALUES ('i@t','x','R','r')").run();
  db.prepare("INSERT INTO categories (restaurant_id,name) VALUES (1,'C')").run();
  db.prepare("INSERT INTO items (restaurant_id,category_id,name,price) VALUES (1,1,'Plato',100)").run();
  for (let i = 0; i < MAX_IMAGES; i++) addImageRow(1, 1, String(i).padStart(24, "a"), 800, 600, `alt ${i}`);
  assert.equal(imageCount(1), MAX_IMAGES);
  const pos = (db.prepare("SELECT position FROM item_images WHERE item_id=1 ORDER BY id").all() as { position: number }[]).map((x) => x.position);
  assert.deepEqual(pos, [0, 1, 2, 3]);
  db.prepare("DELETE FROM items WHERE id=1").run();
  assert.equal(imageCount(1), 0, "images cascade with their item");
});

test("legacy font values migrate to the nearest remaining family", async () => {
  const { fontById, FONTS } = await import("../lib/templates.ts");
  assert.equal(FONTS.length, 5);
  for (const [old, now] of [["playfair", "serif"], ["lora", "serif"], ["dmserif", "serif"], ["inter", "sans"], ["montserrat", "sans"], ["courier", "mono"], ["caveat", "script"], ["bebas", "poster"], ["nope", "serif"]]) assert.equal(fontById(old).id, now);
});
