"use client";
import { useActionState, useEffect, useRef } from "react";
import { login } from "@/app/actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const err = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (state?.error) err.current?.focus(); }, [state]);
  return (
    <form action={action} className="card stack narrow" aria-busy={pending}>
      <label>Email<input name="email" type="email" required autoComplete="email" defaultValue={state?.values?.email} key={state?.values?.email} /></label>
      <label>Contrasena<input name="password" type="password" required autoComplete="current-password" /></label>
      {state?.error && <p ref={err} tabIndex={-1} className="notice err" role="alert">{state.error}</p>}
      <button className="btn primary lg" disabled={pending}>{pending ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
