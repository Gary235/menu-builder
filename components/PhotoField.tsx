"use client";
import { useState } from "react";
import { useToast } from "./Toast";

export default function PhotoField({ name, initial = "", label = "Foto (opcional)", onChange }: { name: string; initial?: string; label?: string; onChange?: (url: string) => void }) {
  const toast = useToast();
  const [url, setUrl] = useState(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (u: string) => { setUrl(u); onChange?.(u); };
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target, file = input.files?.[0]; if (!file) return;
    setErr("");
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) { setErr("Solo se aceptan imagenes JPG, PNG o WebP."); input.value = ""; return; }
    if (file.size > 3 * 1024 * 1024) { setErr("La imagen pesa mas de 3 MB. Elegi una mas liviana."); input.value = ""; return; }
    setBusy(true);
    const fd = new FormData(); fd.append("file", file);
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd, signal: ctl.signal });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { const m = j.error || (res.status === 401 ? "Tu sesion vencio. Volve a entrar." : "No se pudo subir la imagen."); setErr(m); toast(m, "err"); }
      else { set(j.url); toast("Imagen subida. Se guarda cuando apretes Guardar."); }
    } catch (x) {
      const m = (x as Error).name === "AbortError" ? "La subida tardo demasiado. Revisa tu conexion e intenta de nuevo." : "No pudimos subir la imagen. Revisa tu conexion.";
      setErr(m); toast(m, "err");
    } finally { clearTimeout(t); setBusy(false); input.value = ""; }
  }
  const id = `ph-${name}-${label.length}`;
  return (
    <div className="photo-field" aria-busy={busy}>
      <label htmlFor={id}>{label}</label>
      <div className="photo-row">
        {url && <img src={url} alt="Vista previa de la imagen subida" width={48} height={48} />}
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} disabled={busy} />
        {url && <button type="button" className="btn ghost sm" onClick={() => { set(""); toast("Imagen quitada. Se guarda cuando apretes Guardar."); }}>Quitar</button>}
      </div>
      <small role="status" aria-live="polite">{busy ? "Subiendo imagen..." : ""}</small>
      {err && <small className="err" role="alert">{err}</small>}
      <input type="hidden" name={name} value={url} />
    </div>
  );
}
