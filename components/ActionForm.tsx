"use client";
import { useRef, useState, useTransition } from "react";
import { useToast } from "./Toast";

export type Result = { ok: true; msg?: string } | { error: string };
export const NETWORK_ERROR = "No pudimos conectar con el servidor. Revisa tu conexion e intenta de nuevo.";

type Props = {
  action: (fd: FormData) => Promise<Result>;
  children?: React.ReactNode;
  className?: string;
  /** Submit button */
  label: React.ReactNode; pendingLabel?: string; btnClass?: string; ariaLabel?: string; disabled?: boolean;
  /** window.confirm text for destructive actions */
  confirm?: string;
  /** reset fields after success (add forms) */
  reset?: boolean;
  /** close the enclosing <details> and focus its <summary> after success */
  closeDetails?: boolean;
  /** element id to focus after success (focus would otherwise be lost when the row disappears) */
  focusAfter?: string;
  hideInlineSuccess?: boolean;
};

export default function ActionForm(p: Props) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const ref = useRef<HTMLFormElement>(null);
  const errRef = useRef<HTMLParagraphElement>(null);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    if (p.confirm && !window.confirm(p.confirm)) return;
    const form = e.currentTarget, fd = new FormData(form);
    setError("");
    start(async () => {
      let res: Result;
      try { res = await p.action(fd); } catch { res = { error: NETWORK_ERROR }; }
      if ("error" in res) {
        setError(res.error); toast(res.error, "err");
        setTimeout(() => errRef.current?.focus(), 30);
        return;
      }
      if (res.msg) toast(res.msg, "ok");
      if (p.reset) form.reset();
      const details = p.closeDetails ? form.closest("details") : null;
      if (details) { details.removeAttribute("open"); setTimeout(() => details.querySelector("summary")?.focus(), 30); }
      if (p.focusAfter) setTimeout(() => document.getElementById(p.focusAfter!)?.focus(), 120);
    });
  }
  return (
    <form ref={ref} onSubmit={submit} className={p.className} aria-busy={pending}>
      <fieldset className="bare" disabled={pending}>
        {p.children}
        <button className={p.btnClass ?? "btn sm"} disabled={p.disabled} aria-label={p.ariaLabel}>{pending ? (p.pendingLabel ?? "Guardando...") : p.label}</button>
      </fieldset>
      {error && <p ref={errRef} tabIndex={-1} className="notice err" role="alert">{error}</p>}
    </form>
  );
}
