import bcrypt from "bcryptjs";
import { db, uniqueSlug } from "./db.ts";
import { recordPrice } from "./history.ts";
import { starterById } from "./starters.ts";
import { templateById } from "./templates.ts";

export type NewRestaurant = {
  email: string; password: string; name: string; template: string; starter: string;
  primary?: string; accent?: string; tagline?: string; address?: string; phone?: string; instagram?: string; slug?: string;
};

/** One transaction: account + branding + starter menu. This is the "menu in minutes" path. */
export function createRestaurant(n: NewRestaurant): { id: number; slug: string } {
  const t = templateById(n.template);
  const slug = uniqueSlug(n.slug || n.name);
  const hash = bcrypt.hashSync(n.password, 10);
  const tx = db.transaction(() => {
    const r = db.prepare(
      `INSERT INTO restaurants (email, password_hash, name, slug, tagline, template, primary_color, accent_color, font, address, phone, instagram)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(n.email.toLowerCase(), hash, n.name, slug, n.tagline ?? "", t.id, n.primary || t.primary, n.accent || t.accent, t.font, n.address ?? "", n.phone ?? "", n.instagram ?? "");
    const id = Number(r.lastInsertRowid);
    const starter = starterById(n.starter);
    if (starter) {
      starter.categories.forEach((c, ci) => {
        const cid = Number(db.prepare("INSERT INTO categories (restaurant_id,name,kind,position) VALUES (?,?,?,?)").run(id, c.name, c.kind, ci).lastInsertRowid);
        c.items.forEach(([name, desc, price], ii) => {
          const iid = Number(db.prepare("INSERT INTO items (restaurant_id,category_id,name,description,price,position) VALUES (?,?,?,?,?,?)").run(id, cid, name, desc, price, ii).lastInsertRowid);
          recordPrice(id, iid, null, price, "initial", "Precio inicial");
        });
      });
    }
    return { id, slug };
  });
  return tx();
}
