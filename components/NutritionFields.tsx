import { ALLERGENS, DIETS, DISCLAIMER, NUTRIENTS, fmtNum, parseList, parseNutrition } from "@/lib/nutrition";
import { ALLERGEN_IDS, DIET_IDS } from "@/lib/nutrition";
import { saveNutrition } from "@/app/actions";
import ActionForm from "./ActionForm";

export default function NutritionFields({ itemId, name, nutrition, allergens, diets }: { itemId: number; name: string; nutrition: string; allergens: string; diets: string }) {
  const n = parseNutrition(nutrition), al = parseList(allergens, ALLERGEN_IDS), di = parseList(diets, DIET_IDS);
  return (
    <ActionForm action={saveNutrition} className="stack" label="Guardar nutricion y alergenos" btnClass="btn primary sm" ariaLabel={`Guardar nutricion de ${name}`}>
      <input type="hidden" name="id" value={itemId} />
      <h3>Informacion nutricional (opcional)</h3>
      <div className="grid-form nutri">
        <label>Porcion<input name="serving" defaultValue={n.serving ?? ""} maxLength={40} placeholder="ej. 1 unidad / 250 g" /></label>
        {NUTRIENTS.map((k) => (
          <label key={k.key}>{k.label} ({k.unit})<input name={k.key} inputMode="decimal" defaultValue={n[k.key] !== undefined ? fmtNum(n[k.key]!) : ""} /></label>
        ))}
      </div>
      <fieldset className="chips"><legend>Alergenos que contiene</legend>
        {ALLERGENS.map((a) => <label key={a.id} className="chip"><input type="checkbox" name="allergen" value={a.id} defaultChecked={al.includes(a.id)} /><span><b>{a.code}</b> {a.label}</span></label>)}
      </fieldset>
      <fieldset className="chips"><legend>Etiquetas</legend>
        {DIETS.map((d) => <label key={d.id} className="chip"><input type="checkbox" name="diet" value={d.id} defaultChecked={di.includes(d.id)} /><span><b>{d.code}</b> {d.label}</span></label>)}
      </fieldset>
      <p className="muted"><small>{DISCLAIMER}</small></p>
    </ActionForm>
  );
}
