"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { saveQr, verifyQr } from "@/app/actions";
import { QR_ICONS, qrRisks, type QrStyle } from "@/lib/qrstyle";
import { ICON_SVG } from "@/lib/qricons";
import type { QrVerdict } from "@/lib/qrverify";
import { useToast } from "./Toast";
import DownloadLink from "./DownloadLink";
import { NETWORK_ERROR } from "./ActionForm";
import { contrast } from "@/lib/color";

export default function QrStudio({ slug, initial, hasLogo, brand, url }: { slug: string; initial: QrStyle; hasLogo: boolean; brand: string; url: string }) {
  const toast = useToast();
  const [s, setS] = useState<QrStyle>(initial);
  const [verdict, setVerdict] = useState<QrVerdict | null>(null);
  const [checking, setChecking] = useState(true);
  const [saving, startSave] = useTransition();
  const [imgErr, setImgErr] = useState(false);
  const up = <K extends keyof QrStyle>(k: K, v: QrStyle[K]) => { setS((o) => ({ ...o, [k]: v })); setImgErr(false); };
  const qs = useMemo(() => new URLSearchParams({ fg: s.fg, bg: s.bg, dots: s.dots, corners: s.corners, frame: s.frame, caption: s.caption, icon: s.icon, iconSize: s.iconSize }).toString(), [s]);
  const risks = useMemo(() => qrRisks(s, hasLogo), [s, hasLogo]);

  // Automatic decode check on the server (render -> rasterise -> decode), debounced.
  useEffect(() => {
    setChecking(true);
    let live = true;
    const t = setTimeout(async () => {
      try { const v = await verifyQr(s); if (live) setVerdict(v); } catch { if (live) setVerdict({ ok: false, decoded: null, risks: [], message: NETWORK_ERROR }); }
      if (live) setChecking(false);
    }, 600);
    return () => { live = false; clearTimeout(t); };
  }, [s]);

  const bad = risks.some((r) => r.level === "bad") || (verdict && !verdict.ok && !checking);
  const base = `/m/${slug}/qr?${qs}`;
  return (
    <div className="qr-grid">
      <form className="card stack" onSubmit={(e) => e.preventDefault()} aria-label="Personalizar QR">
        <h2>Personaliza tu QR</h2>
        <div className="grid-form">
          <label>Color del codigo<input type="color" value={s.fg} onChange={(e) => up("fg", e.target.value)} /></label>
          <label>Color de fondo<input type="color" value={s.bg} onChange={(e) => up("bg", e.target.value)} /></label>
        </div>
        <div className="actions">
          <button type="button" className="btn ghost sm" onClick={() => { setS((o) => ({ ...o, fg: contrast(brand, o.bg) >= 4.5 ? brand : "#1c1916" })); setImgErr(false); }}>Usar el color de mi marca</button>
          <button type="button" className="btn ghost sm" onClick={() => { setS((o) => ({ ...o, fg: "#000000", bg: "#ffffff" })); setImgErr(false); }}>Negro sobre blanco (el mas seguro)</button>
        </div>
        <div className="grid-form">
          <label>Estilo de puntos<select value={s.dots} onChange={(e) => up("dots", e.target.value as QrStyle["dots"])}><option value="square">Cuadrados</option><option value="rounded">Redondeados</option><option value="dots">Circulos</option></select></label>
          <label>Esquinas<select value={s.corners} onChange={(e) => up("corners", e.target.value as QrStyle["corners"])}><option value="square">Cuadradas</option><option value="rounded">Redondeadas</option><option value="circle">Circulares</option></select></label>
          <label>Marco<select value={s.frame} onChange={(e) => up("frame", e.target.value as QrStyle["frame"])}><option value="none">Sin marco</option><option value="box">Marco con leyenda abajo</option><option value="banner">Marco con leyenda arriba</option></select></label>
          <label>Leyenda<input value={s.caption} maxLength={28} disabled={s.frame === "none"} onChange={(e) => up("caption", e.target.value)} placeholder="Escanea el menu" /></label>
        </div>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 700, fontSize: ".82rem" }}>Imagen en el centro</legend>
          <div className="icon-grid" role="radiogroup" aria-label="Imagen en el centro">
            <label className="choice"><input type="radio" name="qricon" checked={s.icon === "none"} onChange={() => up("icon", "none")} /><span aria-hidden="true">&mdash;</span><small>Ninguna</small></label>
            <label className="choice" style={hasLogo ? undefined : { opacity: 0.6 }}><input type="radio" name="qricon" checked={s.icon === "logo"} onChange={() => up("icon", "logo")} /><span aria-hidden="true">&#9670;</span><small>{hasLogo ? "Mi logo" : "Logo (sin subir)"}</small></label>
            {QR_ICONS.map((ic) => (
              <label key={ic.id} className="choice"><input type="radio" name="qricon" checked={s.icon === ic.id} onChange={() => up("icon", ic.id)} />
                <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON_SVG[ic.id].replaceAll("CUR", "#1c1916") }} /><small>{ic.label}</small></label>
            ))}
          </div>
          <label>Tamano de la imagen<select value={s.iconSize} disabled={s.icon === "none"} onChange={(e) => up("iconSize", e.target.value as QrStyle["iconSize"])}><option value="s">Chica (recomendado)</option><option value="m">Mediana</option></select></label>
        </fieldset>
        <div className="actions">
          <button type="button" className="btn primary" disabled={saving} aria-busy={saving} onClick={() => startSave(async () => {
            try { const r = await saveQr(s); if ("error" in r) toast(r.error, "err"); else toast(r.msg ?? "Guardado."); } catch { toast(NETWORK_ERROR, "err"); }
          })}>{saving ? "Guardando..." : "Guardar como mi QR"}</button>
        </div>
      </form>

      <div className="stack">
        <div className="qr-prev" aria-live="polite">
          {imgErr ? <p role="alert">No pudimos generar la vista previa. Revisa tu conexion.</p>
            : <img src={`${base}&format=svg`} alt={`Vista previa del codigo QR de ${url}`} width={280} height={s.frame === "none" ? 280 : 340} onError={() => setImgErr(true)} />}
        </div>
        <div role="status" aria-live="polite" aria-atomic="true">
          {checking ? <p className="notice">Verificando que el codigo se lea...</p>
            : verdict?.ok ? <p className="notice ok">{verdict.message}</p> : verdict ? <p className="notice err">{verdict.message}</p> : null}
        </div>
        {risks.length > 0 && (
          <ul className="risk" aria-label="Advertencias de lectura">
            {risks.map((r, i) => <li key={i} className={r.level === "bad" ? "bad" : ""}><b>{r.level === "bad" ? "Riesgo alto: " : "Ojo: "}</b>{r.text}</li>)}
          </ul>
        )}
        {bad && <p className="notice err" role="alert">Esta combinacion puede no leerse. Probala con 2 o 3 celulares antes de imprimir, o elegi otra.</p>}
        <div className="actions">
          <DownloadLink className="btn primary" href={`${base}&format=png&size=1500&download=1`} what="QR (PNG)">Descargar PNG</DownloadLink>
          <DownloadLink className="btn" href={`${base}&format=svg&download=1`} what="QR (SVG)">Descargar SVG</DownloadLink>
          <DownloadLink className="btn" href={`${base}&format=pdf&download=1`} what="QR (PDF)">Descargar PDF</DownloadLink>
        </div>
        <small>Las descargas usan lo que ves en la vista previa. El SVG y el PDF sirven para imprenta; el PNG para redes y pantallas.</small>
      </div>
    </div>
  );
}
