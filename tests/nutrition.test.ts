import test from "node:test";
import assert from "node:assert/strict";
import { validateNutrition, parseNutrition, parseList, hasNutrition, ALLERGEN_IDS, ALLERGENS, DIETS } from "../lib/nutrition.ts";

test("nutrition values are validated and normalised (comma decimals, ranges, consistency)", () => {
  const ok = validateNutrition({ serving: " 1 unidad ", kcal: "245", protein: "10,5", carbs: "24", sugars: "2", fat: "12", satfat: "4.5", fibre: "", sodium: "480" });
  assert.equal(ok.error, undefined);
  assert.deepEqual(ok.value, { serving: "1 unidad", kcal: 245, protein: 10.5, carbs: 24, sugars: 2, fat: 12, satfat: 4.5, sodium: 480 });
  assert.match(validateNutrition({ kcal: "-1" }).error!, /Calorias/);
  assert.match(validateNutrition({ protein: "abc" }).error!, /Proteinas/);
  assert.match(validateNutrition({ kcal: "99999" }).error!, /entre 0 y 5000/);
  assert.match(validateNutrition({ carbs: "5", sugars: "9" }).error!, /azucares/);
  assert.match(validateNutrition({ fat: "5", satfat: "9" }).error!, /saturadas/);
});
test("parseNutrition is safe on junk and empty values", () => {
  assert.deepEqual(parseNutrition(""), {}); assert.deepEqual(parseNutrition("{not json"), {}); assert.equal(hasNutrition(parseNutrition('{"kcal":10}')), true); assert.equal(hasNutrition({}), false);
});
test("allergen and diet lists keep only known ids; the EU/Mercosur set is complete", () => {
  assert.deepEqual(parseList("gluten,bogus,soy", ALLERGEN_IDS), ["gluten", "soy"]);
  assert.deepEqual(ALLERGENS.map((a) => a.id), ["gluten", "lactose", "egg", "fish", "shellfish", "nuts", "peanuts", "soy", "sesame", "celery", "mustard", "sulphites"]);
  assert.deepEqual(DIETS.map((d) => d.id), ["vegetarian", "vegan", "glutenfree", "spicy"]);
  assert.equal(new Set([...ALLERGENS, ...DIETS].map((x) => x.code)).size, ALLERGENS.length + DIETS.length, "codes are unique");
});
