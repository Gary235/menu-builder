"use client";
import { useOptimistic, useTransition } from "react";
import { toggleStock } from "@/app/actions";
import { useToast } from "./Toast";
import { NETWORK_ERROR } from "./ActionForm";

export default function StockToggle({ id, name, available }: { id: number; name: string; available: boolean }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [opt, setOpt] = useOptimistic(available, (_s, v: boolean) => v);
  return (
    <button
      type="button"
      className={`switch ${opt ? "on" : "off"}`}
      aria-pressed={opt}
      aria-busy={pending}
      aria-label={`${name}: ${opt ? "disponible. Marcar como agotado" : "agotado. Marcar como disponible"}`}
      disabled={pending}
      onClick={() => start(async () => {
        setOpt(!opt);
        try {
          const r = await toggleStock(id);
          if ("error" in r) toast(r.error, "err");
          else toast(r.available ? `"${name}" vuelve a estar disponible.` : `"${name}" marcado como agotado en la carta publica.`);
        } catch { toast(NETWORK_ERROR, "err"); }
      })}
    >
      <span className="knob" />
      <span className="lbl">{pending ? "Guardando..." : opt ? "Disponible" : "Agotado"}</span>
    </button>
  );
}
