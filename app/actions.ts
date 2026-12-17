"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, type Restaurant } from "@/lib/db";
import { createRestaurant } from "@/lib/create";
import { allow, clientIp } from "@/lib/ratelimit";
import { createSession, destroySession, requireRestaurant } from "@/lib/auth";
import { newPrice, type Mode, type Rounding } from "@/lib/pricing";
import { fontById, templateById } from "@/lib/templates";
import { recordPrice } from "@/lib/history";
import { formatPrice } from "@/lib/pricing";
import { normalizeQr, type QrStyle } from "@/lib/qrstyle";
import { verifyQrRoundtrip, type QrVerdict } from "@/lib/qrverify";
import { baseUrl } from "@/lib/baseurl";
import { ALLERGEN_IDS, DIET_IDS, hasNutrition, validateNutrition } from "@/lib/nutrition";
import { removeImageFiles, renumber } from "@/lib/images";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const hex = (v: string, fb: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : fb);

export type FormState = { error?: string; values?: Record<string, string> } | undefined;

export async function signup(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email").toLowerCase(), password = str(f, "password"), name = str(f, "name");
  const values = { name, email };
  if (!allow(`signup:${await clientIp()}`, 5, 60 * 60 * 1000)) return { error: "Demasiados registros. Intenta mas tarde.", values };
  if (!name) return { error: "Ingresa el nombre del restaurante.", values };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Email invalido.", values };
  if (password.length < 8) return { error: "La contrasena debe tener al menos 8 caracteres.", values };
  if (db.prepare("SELECT 1 FROM restaurants WHERE email = ?").get(email)) return { error: "Ya existe una cuenta con ese email.", values };
  const r = createRestaurant({
    email, password, name, template: str(f, "template"), starter: str(f, "starter"),
    primary: hex(str(f, "primary"), ""), accent: hex(str(f, "accent"), ""),
  });
  await createSession(r.id);
  redirect("/dashboard?welcome=1");
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const ip = await clientIp(), em = str(f, "email").toLowerCase();
  if (!allow(`login-ip:${ip}`, 20, 15 * 60 * 1000) || !allow(`login-em:${em}`, 8, 15 * 60 * 1000))
    return { error: "Demasiados intentos. Espera unos minutos e intenta de nuevo.", values: { email: em } };
  const row = db.prepare("SELECT * FROM restaurants WHERE email = ?").get(str(f, "email").toLowerCase()) as Restaurant | undefined;
  if (!row || !bcrypt.compareSync(str(f, "password"), row.password_hash)) return { error: "Email o contrasena incorrectos.", values: { email: str(f, "email") } };
  await createSession(row.id);
  redirect("/dashboard");
}

export async function logout() { await destroySession(); redirect("/"); }

function touch() { revalidatePath("/dashboard", "layout"); }

export type Result = { ok: true; msg?: string } | { error: string };
const KINDS = ["food", "drink", "other"];
const kindOf = (f: FormData) => (KINDS.includes(str(f, "kind")) ? str(f, "kind") : "food");
/** Whole pesos >= 0, or null when the text is not a usable price. */
function parsePrice(f: FormData): number | null {
  const raw = str(f, "price").replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "");
  if (raw === "" || !Number.isFinite(Number(raw))) return null;
  const n = Math.round(Number(raw));
  return n >= 0 && n <= 99_999_999 ? n : null;
}
const BADPRICE = "Ingresa un precio valido: solo numeros, de 0 en adelante.";

export async function addCategory(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const name = str(f, "name"); if (!name) return { error: "Escribi el nombre de la categoria." };
  if (name.length > 60) return { error: "El nombre de la categoria es muy largo (maximo 60)." };
  const pos = (db.prepare("SELECT COALESCE(MAX(position),-1)+1 p FROM categories WHERE restaurant_id=?").get(r.id) as { p: number }).p;
  db.prepare("INSERT INTO categories (restaurant_id,name,kind,position) VALUES (?,?,?,?)").run(r.id, name, kindOf(f), pos);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: `Categoria "${name}" creada.` };
}
export async function updateCategory(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const name = str(f, "name"); if (!name) return { error: "El nombre de la categoria no puede quedar vacio." };
  if (name.length > 60) return { error: "El nombre de la categoria es muy largo (maximo 60)." };
  const res = db.prepare("UPDATE categories SET name=?, kind=? WHERE id=? AND restaurant_id=?").run(name, kindOf(f), Number(f.get("id")), r.id);
  if (!res.changes) return { error: "Esa categoria ya no existe. Recarga la pagina." };
  db.prepare("UPDATE price_history SET category_name=? WHERE category_id=? AND restaurant_id=?").run(name, Number(f.get("id")), r.id);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: "Categoria guardada." };
}
export async function deleteCategory(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const res = db.prepare("DELETE FROM categories WHERE id=? AND restaurant_id=?").run(Number(f.get("id")), r.id);
  if (!res.changes) return { error: "Esa categoria ya no existe." };
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: "Categoria eliminada." };
}
export async function moveCategory(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const id = Number(f.get("id")), dir = str(f, "dir") === "up" ? -1 : 1;
  const cats = db.prepare("SELECT id FROM categories WHERE restaurant_id=? ORDER BY position,id").all(r.id) as { id: number }[];
  const i = cats.findIndex((c) => c.id === id), j = i + dir;
  if (i < 0) return { error: "Esa categoria ya no existe. Recarga la pagina." };
  if (j < 0 || j >= cats.length) return { error: dir < 0 ? "Ya es la primera categoria." : "Ya es la ultima categoria." };
  [cats[i], cats[j]] = [cats[j], cats[i]];
  const up = db.prepare("UPDATE categories SET position=? WHERE id=?");
  db.transaction(() => cats.forEach((c, p) => up.run(p, c.id)))();
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: `Categoria movida a la posicion ${j + 1} de ${cats.length}.` };
}

export async function addItem(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const cid = Number(f.get("category_id")), name = str(f, "name");
  const cat = db.prepare("SELECT id FROM categories WHERE id=? AND restaurant_id=?").get(cid, r.id);
  if (!cat) return { error: "Esa categoria ya no existe. Recarga la pagina." };
  if (!name) return { error: "Escribi el nombre del producto." };
  if (name.length > 80) return { error: "El nombre del producto es muy largo (maximo 80)." };
  const pr = parsePrice(f); if (pr === null) return { error: BADPRICE };
  const pos = (db.prepare("SELECT COALESCE(MAX(position),-1)+1 p FROM items WHERE category_id=?").get(cid) as { p: number }).p;
  const iid = Number(db.prepare("INSERT INTO items (restaurant_id,category_id,name,description,price,photo_url,position) VALUES (?,?,?,?,?,?,?)")
    .run(r.id, cid, name, str(f, "description").slice(0, 300), pr, "", pos).lastInsertRowid);
  recordPrice(r.id, iid, null, pr, "initial", "Producto nuevo");
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: `"${name}" agregado.` };
}
export async function updateItem(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const name = str(f, "name"); if (!name) return { error: "El nombre del producto no puede quedar vacio." };
  if (name.length > 80) return { error: "El nombre del producto es muy largo (maximo 80)." };
  const pr = parsePrice(f); if (pr === null) return { error: BADPRICE };
  const id = Number(f.get("id"));
  const cur = db.prepare("SELECT price FROM items WHERE id=? AND restaurant_id=?").get(id, r.id) as { price: number } | undefined;
  if (!cur) return { error: "Ese producto ya no existe. Recarga la pagina." };
  db.prepare("UPDATE items SET name=?, description=?, price=? WHERE id=? AND restaurant_id=?")
    .run(name, str(f, "description").slice(0, 300), pr, id, r.id);
  db.prepare("UPDATE price_history SET item_name=? WHERE item_id=? AND restaurant_id=?").run(name, id, r.id);
  if (cur.price !== pr) recordPrice(r.id, id, cur.price, pr, "manual", "Edicion manual");
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: cur.price !== pr ? `"${name}" guardado. Precio: ${formatPrice(cur.price)} a ${formatPrice(pr)}.` : `"${name}" guardado.` };
}
export async function deleteItem(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const id = Number(f.get("id"));
  const files = (db.prepare("SELECT file FROM item_images WHERE item_id=? AND restaurant_id=?").all(id, r.id) as { file: string }[]).map((x) => x.file);
  const res = db.prepare("DELETE FROM items WHERE id=? AND restaurant_id=?").run(id, r.id);
  if (!res.changes) return { error: "Ese producto ya no existe." };
  files.forEach(removeImageFiles);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: "Producto eliminado." };
}
export async function toggleStock(id: number): Promise<{ ok: true; available: boolean } | { error: string }> {
  const r = await requireRestaurant();
  const res = db.prepare("UPDATE items SET available = 1 - available WHERE id=? AND restaurant_id=?").run(id, r.id);
  if (!res.changes) return { error: "Ese producto ya no existe. Recarga la pagina." };
  const row = db.prepare("SELECT available FROM items WHERE id=? AND restaurant_id=?").get(id, r.id) as { available: number };
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, available: !!row.available };
}

// ---- Images + nutrition -------------------------------------------------
type ImgRow = { id: number; item_id: number; file: string; position: number };
function ownImage(restaurantId: number, id: number): ImgRow | undefined {
  return db.prepare("SELECT id,item_id,file,position FROM item_images WHERE id=? AND restaurant_id=?").get(id, restaurantId) as ImgRow | undefined;
}
const siblings = (itemId: number) => (db.prepare("SELECT id FROM item_images WHERE item_id=? ORDER BY position,id").all(itemId) as { id: number }[]).map((x) => x.id);

export async function deleteImage(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const im = ownImage(r.id, Number(f.get("id")));
  if (!im) return { error: "Esa imagen ya no existe." };
  db.prepare("DELETE FROM item_images WHERE id=?").run(im.id);
  renumber(im.item_id, siblings(im.item_id));
  removeImageFiles(im.file);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: "Imagen eliminada." };
}
export async function moveImage(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const im = ownImage(r.id, Number(f.get("id")));
  if (!im) return { error: "Esa imagen ya no existe." };
  const ids = siblings(im.item_id), i = ids.indexOf(im.id), j = i + (str(f, "dir") === "left" ? -1 : 1);
  if (j < 0 || j >= ids.length) return { error: "No se puede mover mas en esa direccion." };
  [ids[i], ids[j]] = [ids[j], ids[i]];
  renumber(im.item_id, ids);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: j === 0 ? "Esta imagen ahora es la portada." : `Imagen movida a la posicion ${j + 1}.` };
}
export async function setCover(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const im = ownImage(r.id, Number(f.get("id")));
  if (!im) return { error: "Esa imagen ya no existe." };
  renumber(im.item_id, [im.id, ...siblings(im.item_id).filter((x) => x !== im.id)]);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: "Portada actualizada." };
}
export async function updateImageAlt(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const im = ownImage(r.id, Number(f.get("id")));
  if (!im) return { error: "Esa imagen ya no existe." };
  const alt = str(f, "alt");
  if (alt.length > 140) return { error: "El texto alternativo es muy largo (maximo 140 caracteres)." };
  db.prepare("UPDATE item_images SET alt=? WHERE id=?").run(alt, im.id);
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: alt ? "Texto alternativo guardado." : "Texto alternativo vacio: se usara el nombre del producto." };
}
export async function saveNutrition(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const id = Number(f.get("id"));
  const raw = Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string"));
  const { value, error } = validateNutrition(raw);
  if (error) return { error };
  const allergens = f.getAll("allergen").map(String).filter((x) => ALLERGEN_IDS.includes(x));
  const diets = f.getAll("diet").map(String).filter((x) => DIET_IDS.includes(x));
  if (diets.includes("vegan") && allergens.some((a) => ["lactose", "egg", "fish", "shellfish"].includes(a))) return { error: "Un producto vegano no puede contener lactosa, huevo, pescado ni mariscos." };
  const res = db.prepare("UPDATE items SET nutrition=?, allergens=?, diets=? WHERE id=? AND restaurant_id=?")
    .run(hasNutrition(value) ? JSON.stringify(value) : "", allergens.join(","), diets.join(","), id, r.id);
  if (!res.changes) return { error: "Ese producto ya no existe. Recarga la pagina." };
  touch(); revalidatePath(`/m/${r.slug}`);
  return { ok: true, msg: "Informacion nutricional guardada." };
}

// ---- Bulk price update -------------------------------------------------
export type BulkInput = { scope: string; mode: Mode; value: number; rounding: Rounding };
export type BulkRow = { id: number; name: string; category: string; old: number; next: number };

function bulkRows(r: Restaurant, b: BulkInput): BulkRow[] {
  if (!Number.isFinite(b.value)) return [];
  let where = "i.restaurant_id = ?"; const args: (string | number)[] = [r.id];
  if (b.scope === "food" || b.scope === "drink") { where += " AND c.kind = ?"; args.push(b.scope); }
  else if (b.scope.startsWith("cat:")) { where += " AND c.id = ?"; args.push(Number(b.scope.slice(4))); }
  const rows = db.prepare(
    `SELECT i.id, i.name, c.name category, i.price old FROM items i JOIN categories c ON c.id=i.category_id WHERE ${where} ORDER BY c.position, i.position`
  ).all(...args) as Omit<BulkRow, "next">[];
  const rounding = (["none", "1", "10", "50", "100"].includes(b.rounding) ? b.rounding : "none") as Rounding;
  const mode: Mode = b.mode === "amount" ? "amount" : "percent";
  return rows.map((x) => ({ ...x, next: newPrice(x.old, mode, b.value, rounding) }));
}
function bulkNote(r: Restaurant, b: BulkInput): string {
  const sign = b.value > 0 ? "+" : "";
  const what = b.mode === "amount" ? `${sign}$${b.value}` : `${sign}${b.value}%`;
  let scope = "toda la carta";
  if (b.scope === "food") scope = "toda la comida"; else if (b.scope === "drink") scope = "todas las bebidas";
  else if (b.scope.startsWith("cat:")) {
    const c = db.prepare("SELECT name FROM categories WHERE id=? AND restaurant_id=?").get(Number(b.scope.slice(4)), r.id) as { name: string } | undefined;
    scope = `categoria ${c?.name ?? "?"}`;
  }
  const rd = b.rounding === "none" || b.rounding === "1" ? "" : `, redondeo a $${b.rounding}`;
  return `Ajuste masivo ${what} a ${scope}${rd}`;
}

export async function previewBulk(b: BulkInput): Promise<BulkRow[]> {
  return bulkRows(await requireRestaurant(), b);
}
export async function applyBulk(b: BulkInput): Promise<{ updated: number }> {
  const r = await requireRestaurant();
  const rows = bulkRows(r, b).filter((x) => x.next !== x.old);
  const up = db.prepare("UPDATE items SET price=? WHERE id=? AND restaurant_id=?");
  const note = bulkNote(r, b);
  db.transaction(() => rows.forEach((x) => { up.run(x.next, x.id, r.id); recordPrice(r.id, x.id, x.old, x.next, "bulk", note); }))();
  touch(); revalidatePath(`/m/${r.slug}`);
  return { updated: rows.length };
}

// ---- Branding ------------------------------------------------------------
export async function saveDesign(f: FormData): Promise<Result> {
  const r = await requireRestaurant();
  const name = str(f, "name"); if (!name) return { error: "El nombre es obligatorio." };
  const tpl = templateById(str(f, "template")), font = fontById(str(f, "font"));
  let slug = str(f, "slug").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (slug.length < 3) return { error: "La direccion debe tener al menos 3 caracteres (letras, numeros y guiones)." };
  const clash = db.prepare("SELECT 1 FROM restaurants WHERE slug=? AND id<>?").get(slug, r.id);
  if (clash) return { error: "Esa direccion ya esta en uso. Proba con otra." };
  const logo = str(f, "logo_url");
  db.prepare(`UPDATE restaurants SET name=?, slug=?, tagline=?, logo_url=?, template=?, primary_color=?, accent_color=?, font=?,
    address=?, phone=?, instagram=? WHERE id=?`).run(name, slug, str(f, "tagline"), logo, tpl.id, hex(str(f, "primary"), r.primary_color),
    hex(str(f, "accent"), r.accent_color), font.id, str(f, "address"), str(f, "phone"), str(f, "instagram"), r.id);
  touch(); revalidatePath(`/m/${r.slug}`); revalidatePath(`/m/${slug}`);
  return { ok: true, msg: slug !== r.slug ? `Diseno guardado. Tu carta ahora vive en /m/${slug} (el QR ya apunta ahi).` : "Diseno guardado. La carta publica ya lo muestra." };
}

// ---- QR ------------------------------------------------------------------
export async function saveQr(style: QrStyle): Promise<Result> {
  const r = await requireRestaurant();
  const s = normalizeQr(style);
  db.prepare("UPDATE restaurants SET qr_style=? WHERE id=?").run(JSON.stringify(s), r.id);
  revalidatePath("/dashboard/share"); revalidatePath(`/m/${r.slug}/qr`);
  return { ok: true, msg: "Estilo del QR guardado. Los descargables ya lo usan." };
}
export async function verifyQr(style: QrStyle): Promise<QrVerdict> {
  const r = await requireRestaurant();
  return verifyQrRoundtrip(`${await baseUrl()}/m/${r.slug}`, normalizeQr(style), r.logo_url);
}
