"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { signup } from "@/app/actions";
import { TEMPLATES } from "@/lib/templates";
import { STARTERS } from "@/lib/starters";

export default function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  const [starter, setStarter] = useState(STARTERS[0].id);
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const err = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (state?.error) err.current?.focus(); }, [state]);
  const t = TEMPLATES.find((x) => x.id === tpl)!;
  const [colors, setColors] = useState<{ p?: string; a?: string }>({});
  return (
    <form action={action} className="card stack" aria-busy={pending}>
      <h2>1. Tu restaurante</h2>
      <label>Nombre del restaurante<input name="name" required maxLength={60} autoComplete="organization" defaultValue={state?.values?.name} key={state?.values?.name} /></label>
      <div className="grid-form">
        <label>Email<input name="email" type="email" required autoComplete="email" defaultValue={state?.values?.email} key={state?.values?.email} /></label>
        <label>Contrasena (min. 8)<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
      </div>
      <h2>2. Elegi un estilo</h2>
      <div className="choices">
        {TEMPLATES.map((x) => (
          <label key={x.id} className={`choice ${tpl === x.id ? "sel" : ""}`}>
            <input type="radio" name="template" value={x.id} checked={tpl === x.id} onChange={() => { setTpl(x.id); setColors({}); }} />
            <span className="swatch" style={{ background: `linear-gradient(135deg, ${x.paper} 0 30%, ${x.primary} 30% 65%, ${x.accent} 65%)` }} />
            <b>{x.name}</b><small>{x.description}</small>
          </label>
        ))}
      </div>
      <div className="grid-form">
        <label>Color principal<input type="color" name="primary" value={colors.p ?? t.primary} onChange={(e) => setColors((c) => ({ ...c, p: e.target.value }))} /></label>
        <label>Color de acento<input type="color" name="accent" value={colors.a ?? t.accent} onChange={(e) => setColors((c) => ({ ...c, a: e.target.value }))} /></label>
      </div>
      <h2>3. Carta inicial (la editas despues)</h2>
      <div className="choices">
        {STARTERS.map((s) => (
          <label key={s.id} className="choice">
            <input type="radio" name="starter" value={s.id} checked={starter === s.id} onChange={() => setStarter(s.id)} />
            <b>{s.name}</b><small>{s.description}</small>
          </label>
        ))}
        <label className="choice"><input type="radio" name="starter" value="" checked={starter === ""} onChange={() => setStarter("")} /><b>En blanco</b><small>Empezar desde cero.</small></label>
      </div>
      {state?.error && <p ref={err} tabIndex={-1} className="notice err" role="alert">{state.error}</p>}
      <button className="btn primary lg" disabled={pending}>{pending ? "Creando..." : "Crear mi carta"}</button>
    </form>
  );
}
