import { db } from "../lib/db.ts";
import { createRestaurant } from "../lib/create.ts";
import sharp from "sharp";
import { processImage, addImageRow } from "../lib/images.ts";
import { placeholderSvg, type Kind } from "../lib/placeholder.ts";

const existing = db.prepare("SELECT slug FROM restaurants WHERE slug = 'don-esteban'").get();
if (existing) {
  console.log("Demo already seeded -> /m/don-esteban");
} else {
  const { id, slug } = createRestaurant({
    email: "demo@menu.test", password: "demo1234", name: "Parrilla Don Esteban", slug: "don-esteban",
    template: "clasico", starter: "parrilla", tagline: "Parrilla desde 1987 - Buenos Aires",
    address: "Av. Corrientes 1234, CABA", phone: "+54 11 5555-1234", instagram: "@donesteban",
  });
  // One sold-out item to showcase the toggle
  db.prepare("UPDATE items SET available = 0 WHERE restaurant_id = ? AND name LIKE 'Molleja%'").run(id);
  console.log(`Seeded demo. Login demo@menu.test / demo1234 -> public menu /m/${slug}`);
}

// Demo-only: synthetic price history so the "Historial" charts have something to show (monthly adjustments over ~5 months).
{
  const demo = db.prepare("SELECT id FROM restaurants WHERE slug = 'don-esteban'").get() as { id: number } | undefined;
  const old = demo ? (db.prepare("SELECT COUNT(*) n FROM price_history WHERE restaurant_id = ? AND created_at < datetime('now','-3 days')").get(demo.id) as { n: number }) : { n: 1 };
  if (demo && old.n === 0) {
    const items = db.prepare("SELECT i.id, i.name, i.price, i.category_id, c.name cat FROM items i JOIN categories c ON c.id=i.category_id WHERE i.restaurant_id=?").all(demo.id) as
      { id: number; name: string; price: number; category_id: number; cat: string }[];
    const steps = [[150, 6], [120, 5], [90, 7], [60, 4], [30, 6]]; // [days ago, % increase applied to everything]
    const ins = db.prepare(`INSERT INTO price_history (restaurant_id,item_id,item_name,category_id,category_name,old_price,new_price,source,note,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,datetime('now', ?))`);
    db.transaction(() => {
      db.prepare("DELETE FROM price_history WHERE restaurant_id=?").run(demo.id);
      for (const it of items) {
        const factor = steps.reduce((a, [, p]) => a * (1 + p / 100), 1);
        let price = Math.round(it.price / factor / 100) * 100 || 100;
        ins.run(demo.id, it.id, it.name, it.category_id, it.cat, null, price, "initial", "Precio inicial (datos de demo)", `-${steps[0][0] + 5} days`);
        steps.forEach(([days, p], k) => {
          // drinks move a little more than food, so the category charts differ
          const extra = it.cat === "Bebidas" ? 2 : 0;
          const next = k === steps.length - 1 ? it.price : Math.round(price * (1 + (p + extra) / 100) / 100) * 100;
          if (next !== price) ins.run(demo.id, it.id, it.name, it.category_id, it.cat, price, next, "bulk", `Ajuste masivo +${p}% a toda la carta, redondeo a $100`, `-${days} days`);
          price = next;
        });
      }
    })();
    console.log("Seeded demo price history.");
  }
}

// Demo-only: placeholder images (our own generated SVG art) + nutrition / allergens / tags on a few dishes.
{
  const demo = db.prepare("SELECT id FROM restaurants WHERE slug = 'don-esteban'").get() as { id: number } | undefined;
  if (demo) {
    const spec: [string, Kind, number, string, object, string, string][] = [
      // [name prefix, art, image count, alt, nutrition, allergens, diets]
      ["Bife de chorizo", "grill", 3, "Bife de chorizo a la parrilla en plato", { serving: "400 g", kcal: 820, protein: 64, carbs: 2, sugars: 0, fat: 61, satfat: 24, fibre: 0, sodium: 780 }, "", "glutenfree"],
      ["Provoleta", "cheese", 2, "Provoleta fundida con oregano", { serving: "1 porcion (180 g)", kcal: 520, protein: 32, carbs: 4, sugars: 2, fat: 41, satfat: 26, fibre: 0, sodium: 1100 }, "lactose", "vegetarian,glutenfree"],
      ["Empanadas", "pastry", 2, "Empanada de carne cortada a cuchillo", { serving: "1 unidad (90 g)", kcal: 245, protein: 10, carbs: 24, sugars: 2, fat: 12, satfat: 4.5, fibre: 1.5, sodium: 480 }, "gluten,egg", ""],
      ["Flan casero", "pastry", 2, "Flan casero con dulce de leche", { serving: "1 porcion (150 g)", kcal: 310, protein: 8, carbs: 44, sugars: 38, fat: 11, satfat: 5, fibre: 0, sodium: 120 }, "lactose,egg", "vegetarian,glutenfree"],
      ["Cerveza artesanal", "drink", 1, "Pinta de cerveza artesanal", { serving: "473 ml", kcal: 210, protein: 2, carbs: 17, sugars: 1, fat: 0, satfat: 0, fibre: 0, sodium: 15 }, "gluten,sulphites", "vegan"],
      ["Ensalada mixta", "salad", 1, "Ensalada mixta de lechuga, tomate y cebolla", { serving: "1 plato (250 g)", kcal: 70, protein: 2, carbs: 12, sugars: 6, fat: 2, satfat: 0.3, fibre: 4, sodium: 25 }, "", "vegan,vegetarian,glutenfree"],
      ["Chorizo criollo", "grill", 1, "Chorizo criollo con pan de campo", { serving: "1 unidad + pan (180 g)", kcal: 560, protein: 24, carbs: 28, sugars: 2, fat: 38, satfat: 14, fibre: 2, sodium: 1300 }, "gluten,mustard", "spicy"],
      ["Panqueque", "pastry", 1, "Panqueque con dulce de leche flambeado", { serving: "1 porcion (160 g)", kcal: 430, protein: 9, carbs: 62, sugars: 40, fat: 16, satfat: 9, fibre: 1, sodium: 180 }, "gluten,lactose,egg", "vegetarian"],
    ];
    let done = 0;
    for (const [prefix, kind, count, alt, nutri, allergens, diets] of spec) {
      const it = db.prepare("SELECT id FROM items WHERE restaurant_id=? AND name LIKE ?").get(demo.id, prefix + "%") as { id: number } | undefined;
      if (!it) continue;
      const has = (db.prepare("SELECT COUNT(*) n FROM item_images WHERE item_id=?").get(it.id) as { n: number }).n;
      if (has === 0) {
        for (let v = 0; v < count; v++) {
          const png = await sharp(Buffer.from(placeholderSvg(kind, v))).png().toBuffer();
          const out = await processImage(png);
          addImageRow(demo.id, it.id, out.file, out.width, out.height, v === 0 ? alt : "");
        }
        db.prepare("UPDATE items SET nutrition=?, allergens=?, diets=? WHERE id=?").run(JSON.stringify(nutri), allergens, diets, it.id);
        done++;
      }
    }
    if (done) console.log(`Seeded demo images + nutrition on ${done} items.`);
  }
}
