import { requireRestaurant } from "@/lib/auth";
import { getMenu } from "@/lib/db";
import DesignForm from "@/components/DesignForm";
export const metadata = { title: "Diseno y marca" };
export default async function Design() {
  const r = await requireRestaurant();
  const cats = getMenu(r).categories.map((c) => ({ id: c.id, name: c.name, items: c.items.map((i) => ({ id: i.id, name: i.name, description: i.description, price: i.price, photo_url: i.photo_url, available: i.available, nutrition: i.nutrition, allergens: i.allergens, diets: i.diets, images: i.images })) }));
  return <div className="stack"><h1>Diseno y marca</h1><DesignForm r={{ ...r, password_hash: "", email: "" }} cats={cats} /></div>;
}
