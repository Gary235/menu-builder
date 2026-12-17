// Client-safe: nutrition, allergen and dietary vocabulary + parsing/validation. Values are entered by the restaurant.
export const ALLERGENS = [
  { id: "gluten", label: "Gluten", code: "GL" }, { id: "lactose", label: "Lactosa", code: "LA" }, { id: "egg", label: "Huevo", code: "HU" },
  { id: "fish", label: "Pescado", code: "PE" }, { id: "shellfish", label: "Mariscos", code: "MR" }, { id: "nuts", label: "Frutos secos", code: "FS" },
  { id: "peanuts", label: "Mani", code: "MA" }, { id: "soy", label: "Soja", code: "SO" }, { id: "sesame", label: "Sesamo", code: "SE" },
  { id: "celery", label: "Apio", code: "AP" }, { id: "mustard", label: "Mostaza", code: "MO" }, { id: "sulphites", label: "Sulfitos", code: "SU" },
] as const;
export const DIETS = [
  { id: "vegetarian", label: "Vegetariano", code: "V" }, { id: "vegan", label: "Vegano", code: "VG" },
  { id: "glutenfree", label: "Sin gluten", code: "SG" }, { id: "spicy", label: "Picante", code: "PI" },
] as const;
export const ALLERGEN_IDS: string[] = ALLERGENS.map((a) => a.id);
export const DIET_IDS: string[] = DIETS.map((d) => d.id);

export const NUTRIENTS = [
  { key: "kcal", label: "Calorias", unit: "kcal", max: 5000 }, { key: "protein", label: "Proteinas", unit: "g", max: 500 },
  { key: "carbs", label: "Carbohidratos", unit: "g", max: 1000 }, { key: "sugars", label: "Azucares", unit: "g", max: 1000 },
  { key: "fat", label: "Grasas totales", unit: "g", max: 500 }, { key: "satfat", label: "Grasas saturadas", unit: "g", max: 500 },
  { key: "fibre", label: "Fibra", unit: "g", max: 200 }, { key: "sodium", label: "Sodio", unit: "mg", max: 20000 },
] as const;
export type NutrientKey = (typeof NUTRIENTS)[number]["key"];
export type Nutrition = { serving?: string } & Partial<Record<NutrientKey, number>>;

export const DISCLAIMER = "Informacion nutricional, alergenos y etiquetas dieteticas cargados por el restaurante; los valores son aproximados y pueden variar. Si tenes una alergia o una dieta especial, consulta al personal antes de pedir.";

export function parseNutrition(json: string | null | undefined): Nutrition {
  try { const o = JSON.parse(json || "{}"); return o && typeof o === "object" ? validateNutrition(o).value : {}; } catch { return {}; }
}
export const parseList = (csv: string | null | undefined, allowed: string[]) => (csv ?? "").split(",").map((x) => x.trim()).filter((x) => allowed.includes(x));
export const hasNutrition = (n: Nutrition) => !!n.serving || NUTRIENTS.some((k) => n[k.key] !== undefined);

/** Accepts "12,5" or "12.5"; empty -> undefined; invalid / out of range -> error message (Spanish). */
export function validateNutrition(raw: Record<string, unknown>): { value: Nutrition; error?: string } {
  const value: Nutrition = {};
  const serving = String(raw.serving ?? "").trim().slice(0, 40);
  if (serving) value.serving = serving;
  for (const k of NUTRIENTS) {
    const t = String(raw[k.key] ?? "").trim().replace(",", ".");
    if (t === "") continue;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0 || n > k.max) return { value, error: `${k.label}: ingresa un numero entre 0 y ${k.max}.` };
    value[k.key] = Math.round(n * 10) / 10;
  }
  if (value.sugars !== undefined && value.carbs !== undefined && value.sugars > value.carbs) return { value, error: "Los azucares no pueden superar a los carbohidratos." };
  if (value.satfat !== undefined && value.fat !== undefined && value.satfat > value.fat) return { value, error: "Las grasas saturadas no pueden superar a las grasas totales." };
  return { value };
}
export const fmtNum = (n: number) => String(n).replace(".", ",");
