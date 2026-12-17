"use client";
import { useRef, useState, useTransition } from "react";
import { useToast } from "./Toast";
import { NETWORK_ERROR } from "./ActionForm";
import { applyBulk, previewBulk, type BulkRow } from "@/app/actions";
import type { Rounding, Mode } from "@/lib/pricing";
import Odo from "@/components/Odo";

type Cat = { id: number; name: string };

export default function BulkForm({ cats }: { cats: Cat[] }) {
  const [scope, setScope] = useState("all");
  const [mode, setMode] = useState<Mode>("percent");
  const [value, setValue] = useState("8");
  const [rounding, setRounding] = useState<Rounding>("100");
  const [rows, setRows] = useState<BulkRow[] | null>(null);
  const [done, setDone] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const [err, setErr] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  const reset = () => { setRows(null); setDone(""); setErr(""); };
  const input = () => ({ scope, mode, value: Number(value.replace(",", ".")), rounding });
  const valid = value.trim() !== "" && Number.isFinite(input().value);
  const invalidMsg = value.trim() !== "" && !valid ? "Escribi un numero valido (ej. 8, -5 o 12,5)." : "";
  const changed = rows?.filter((r) => r.next !== r.old).length ?? 0;

  return (
    <div className="card">
      <div className="grid-form">
        <label>Aplicar a
          <select value={scope} onChange={(e) => { setScope(e.target.value); setRows(null); setDone(""); }}>
            <option value="all">Toda la carta</option>
            <option value="drink">Todas las bebidas</option>
            <option value="food">Toda la comida</option>
            {cats.map((c) => <option key={c.id} value={`cat:${c.id}`}>Categoria: {c.name}</option>)}
          </select>
        </label>
        <label>Tipo de ajuste
          <select value={mode} onChange={(e) => { setMode(e.target.value as Mode); setRows(null); }}>
            <option value="percent">Porcentaje (%)</option>
            <option value="amount">Monto fijo ($)</option>
          </select>
        </label>
        <label>{mode === "percent" ? "Porcentaje (ej. 8 sube, -5 baja)" : "Monto en pesos (ej. 500 o -200)"}
          <input inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); setRows(null); setDone(""); }} />
        </label>
        <label>Redondeo
          <select value={rounding} onChange={(e) => { setRounding(e.target.value as Rounding); setRows(null); }}>
            <option value="none">Sin redondeo (peso entero)</option>
            <option value="10">Al $10 mas cercano</option>
            <option value="50">Al $50 mas cercano</option>
            <option value="100">Al $100 mas cercano</option>
          </select>
        </label>
      </div>
      <div className="actions">
        <button className="btn" disabled={!valid || pending} aria-busy={pending} onClick={() => start(async () => {
          setDone(""); setErr("");
          try { const res = await previewBulk(input()); setRows(res); setTimeout(() => statusRef.current?.focus(), 50); if (res.length === 0) toast("No hay productos en ese alcance.", "err"); }
          catch { setErr(NETWORK_ERROR); toast(NETWORK_ERROR, "err"); }
        })}>
          {pending && !rows ? "Calculando..." : "Ver vista previa"}
        </button>
      </div>
      {invalidMsg && <p className="notice err" role="alert">{invalidMsg}</p>}
      {err && <p className="notice err" role="alert">{err}</p>}
      {done && <p className="notice ok" role="status" tabIndex={-1} ref={statusRef}>{done}</p>}
      {rows && (
        <>
          <p className="muted" role="status" tabIndex={-1} ref={statusRef}>{rows.length === 0 ? "No hay productos en ese alcance." : `${changed} de ${rows.length} productos cambian de precio. Nada se guardo todavia.`}</p>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Producto</th><th>Categoria</th><th className="num">Antes</th><th className="num">Despues</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={r.next === r.old ? "same" : ""}>
                    <td>{r.name}</td><td>{r.category}</td>
                    <td className="num"><Odo value={r.old} sm /></td>
                    <td className="num"><Odo value={r.next} sm /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button className="btn primary" disabled={pending || changed === 0} aria-busy={pending}
              onClick={() => { if (!confirm(`Actualizar ${changed} precios? Quedan guardados en el historial.`)) return; start(async () => {
                try { const res = await applyBulk(input()); setRows(null); const m = `Listo: ${res.updated} precios actualizados. La carta publica ya muestra los nuevos valores.`; setDone(m); toast(m); setTimeout(() => statusRef.current?.focus(), 80); }
                catch { setErr(NETWORK_ERROR); toast(NETWORK_ERROR, "err"); }
              }); }}>
              {pending ? "Aplicando..." : null}{!pending && <>Aplicar {changed} cambios</>}
            </button>
            <button className="btn ghost" disabled={pending} onClick={() => { setRows(null); toast("Cancelado. No se cambio ningun precio."); }}>Cancelar</button>
          </div>
        </>
      )}
    </div>
  );
}
