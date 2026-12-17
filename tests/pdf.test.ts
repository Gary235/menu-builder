import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mb-pdf-"));
const { layoutMenuPdf } = await import("../lib/pdf.ts");
const { TEMPLATES } = await import("../lib/templates.ts");

const LONG = "Corte seleccionado, cocinado lentamente a la brasa con hierbas frescas, acompanado de salsa de la casa y vegetales de estacion. ".repeat(2);
function menu(template: string, cats: number, perCat: number, long = false) {
  let id = 1;
  return {
    restaurant: { id: 1, email: "", password_hash: "", name: "Restaurante de Prueba con un Nombre Largo", slug: "x", tagline: "Cocina de autor", logo_url: "", template,
      primary_color: "#7a1f2b", accent_color: "#c9a24b", font: "lora", currency: "ARS", address: "Calle 123", phone: "+54 11 5555", instagram: "@x", qr_style: "" },
    categories: Array.from({ length: cats }, (_, ci) => ({
      id: ci + 1, restaurant_id: 1, name: `Categoria numero ${ci + 1}${long ? " con un nombre bastante largo para forzar dos lineas" : ""}`, kind: "food", position: ci,
      items: Array.from({ length: perCat }, (_, ii) => ({
        id: id++, restaurant_id: 1, category_id: ci + 1, name: `Producto ${ci + 1}.${ii + 1}${long && ii % 3 === 0 ? " especial de la casa con nombre extenso" : ""}`,
        description: ii % 2 === 0 || long ? (long ? LONG : "Descripcion corta") : "", price: 1000 + ii * 150, photo_url: "", available: 1, position: ii, nutrition: "", allergens: "", diets: "", images: [],
      })),
    })),
  };
}

function assertRules(res: Awaited<ReturnType<typeof layoutMenuPdf>>, label: string) {
  const { placements: P, bottom } = res;
  for (const p of P) assert.ok(p.y + p.h <= bottom + 0.5 || p.kind === "heading" && false, `${label}: ${p.kind} ${p.name} overflows page ${p.page} (${p.y + p.h} > ${bottom})`);
  // no orphan headings: every heading is directly followed by an item in the same page+column
  P.forEach((p, i) => {
    if (p.kind !== "heading") return;
    const n = P[i + 1];
    assert.ok(n && n.kind === "item" && n.cat === p.cat && n.page === p.page && n.col === p.col, `${label}: orphan heading "${p.name}" on page ${p.page}`);
  });
  // continued headings only when the category really continues from a previous column/page
  const seen = new Set<string>();
  for (const p of P) {
    if (p.kind === "heading") { assert.equal(p.cont, seen.has(p.cat), `${label}: cont flag wrong for ${p.cat}`); seen.add(p.cat); }
  }
  // every item placed exactly once, in order
  const items = P.filter((p) => p.kind === "item").map((p) => p.name);
  assert.equal(new Set(items).size, items.length, `${label}: duplicated items`);
}

for (const t of TEMPLATES) {
  for (const [label, cats, per, long] of [["5 items", 1, 5, false], ["40 items", 5, 8, false], ["150 items", 10, 15, false], ["long text", 6, 8, true]] as const) {
    test(`pdf pagination ${t.id} / ${label}`, async () => {
      const res = await layoutMenuPdf(menu(t.id, cats, per, long) as never);
      assertRules(res, `${t.id}/${label}`);
      assert.equal(res.placements.filter((p) => p.kind === "item").length, cats * per);
      assert.ok(res.buffer.subarray(0, 5).toString() === "%PDF-");
      if (label === "5 items") assert.equal(res.pages, 1);
      if (label === "150 items") assert.ok(res.pages >= 3);
    });
  }
}

test("a long category repeats its heading with (cont.) on the next page", async () => {
  const res = await layoutMenuPdf(menu("clasico", 1, 60) as never);
  const heads = res.placements.filter((p) => p.kind === "heading");
  assert.ok(heads.length >= 2);
  assert.equal(heads[0].cont, false);
  assert.ok(heads.slice(1).every((h) => h.cont));
});

test("thumbnails, allergen codes and the nutrition appendix keep the pagination rules", async () => {
  const sharp = (await import("sharp")).default;
  const { processImage } = await import("../lib/images.ts");
  const img = await processImage(await sharp({ create: { width: 600, height: 400, channels: 3, background: "#c4301c" } }).png().toBuffer());
  for (const t of ["clasico", "rustico", "pizarra", "callejero", "diner"]) {
    const m = menu(t, 6, 14, true) as any;
    m.categories.forEach((c: any) => c.items.forEach((i: any, k: number) => {
      if (k % 2 === 0) i.images = [{ id: i.id, item_id: i.id, file: img.file, alt: "", position: 0, width: 800, height: 600 }];
      if (k % 3 === 0) { i.allergens = "gluten,lactose"; i.diets = "vegetarian"; }
      if (k % 2 === 1) i.nutrition = JSON.stringify({ serving: "1 porcion", kcal: 300 + k, protein: 10, carbs: 30, sugars: 5, fat: 12, satfat: 4, fibre: 2, sodium: 400 });
    }));
    const res = await layoutMenuPdf(m, { images: true, codes: true, appendix: true });
    assertRules({ ...res, placements: res.placements.filter((p) => p.kind !== "row") }, `${t}/media`);
    const rows = res.placements.filter((p) => p.kind === "row");
    assert.equal(rows.length, 6 * 7, "one appendix row per item with nutrition");
    for (const r of rows) assert.ok(r.y + r.h <= res.bottom + 0.5, `${t}: appendix row overflows`);
    assert.ok(new Set(rows.map((r) => r.page)).size >= 2, "appendix spans several pages");
    assert.ok(res.buffer.length > 20_000);
  }
});

test("embedded fonts are the vendored OFL files, not the standard 14", async () => {
  const res = await layoutMenuPdf(menu("clasico", 1, 3) as never);
  const txt = res.buffer.toString("latin1");
  assert.match(txt, /PlayfairDisplay/); assert.ok(!/BaseFont \/Times-/.test(txt));
});
