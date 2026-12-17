"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteImage, moveImage, setCover, updateImageAlt } from "@/app/actions";
import ActionForm from "./ActionForm";
import { useToast } from "./Toast";

type Img = { id: number; file: string; alt: string };
const TYPES = /^image\/(png|jpe?g|webp)$/;

export default function ImageManager({ itemId, itemName, images, limit }: { itemId: number; itemName: string; images: Img[]; limit: number }) {
  const toast = useToast();
  const router = useRouter();
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const full = images.length >= limit;

  function upload(file: File) {
    setErr("");
    if (!TYPES.test(file.type)) return setErr("Solo se aceptan imagenes JPG, PNG o WebP.");
    if (file.size > 5 * 1024 * 1024) return setErr("La imagen pesa mas de 5 MB. Elegi una mas liviana.");
    const fd = new FormData(); fd.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/items/${itemId}/images`);
    xhr.timeout = 60000;
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setPct(Math.round((e.loaded / e.total) * 100)); };
    const fail = (m: string) => { setPct(null); setErr(m); toast(m, "err"); if (input.current) input.current.value = ""; };
    xhr.onerror = () => fail("No pudimos subir la imagen. Revisa tu conexion.");
    xhr.ontimeout = () => fail("La subida tardo demasiado. Revisa tu conexion e intenta de nuevo.");
    xhr.onload = () => {
      let j: { error?: string } = {}; try { j = JSON.parse(xhr.responseText); } catch { /* not json */ }
      if (xhr.status >= 200 && xhr.status < 300) { setPct(null); toast(`Imagen subida a "${itemName}".`); if (input.current) input.current.value = ""; router.refresh(); }
      else fail(j.error || (xhr.status === 401 ? "Tu sesion vencio. Volve a entrar." : "No se pudo subir la imagen."));
    };
    setPct(0); xhr.send(fd);
  }

  return (
    <div className="img-mgr stack" aria-label={`Imagenes de ${itemName}`}>
      <p className="muted"><small>{images.length} de {limit} imagenes. La primera es la portada y se ve en la lista de la carta. Se comprimen y redimensionan automaticamente.</small></p>
      {images.length === 0 && <p className="muted empty-line">Todavia no hay imagenes.</p>}
      <ul className="img-list">
        {images.map((im, i) => (
          <li key={im.id} className="img-card">
            <img src={`/uploads/${im.file}-240.webp`} alt={im.alt || itemName} width={96} height={96} loading="lazy" />
            {i === 0 ? <span className="stamp green">Portada</span> : null}
            <div className="inline wrap">
              {i > 0 && <ActionForm action={setCover} label="Portada" btnClass="btn ghost sm" ariaLabel={`Usar imagen ${i + 1} de ${itemName} como portada`}><input type="hidden" name="id" value={im.id} /></ActionForm>}
              <ActionForm action={moveImage} label="←" btnClass="btn ghost sm" ariaLabel={`Mover imagen ${i + 1} a la izquierda`} disabled={i === 0} pendingLabel="…"><input type="hidden" name="id" value={im.id} /><input type="hidden" name="dir" value="left" /></ActionForm>
              <ActionForm action={moveImage} label="→" btnClass="btn ghost sm" ariaLabel={`Mover imagen ${i + 1} a la derecha`} disabled={i === images.length - 1} pendingLabel="…"><input type="hidden" name="id" value={im.id} /><input type="hidden" name="dir" value="right" /></ActionForm>
              <ActionForm action={deleteImage} label="Eliminar" pendingLabel="Eliminando..." btnClass="btn danger sm" ariaLabel={`Eliminar imagen ${i + 1} de ${itemName}`} confirm={`Eliminar esta imagen de "${itemName}"? Esto no se puede deshacer.`}><input type="hidden" name="id" value={im.id} /></ActionForm>
            </div>
            <ActionForm action={updateImageAlt} className="inline-form" label="Guardar texto" btnClass="btn sm" ariaLabel={`Guardar texto alternativo de la imagen ${i + 1}`}>
              <input type="hidden" name="id" value={im.id} />
              <label className="grow">Texto alternativo<input name="alt" defaultValue={im.alt} placeholder={itemName} maxLength={140} /></label>
            </ActionForm>
          </li>
        ))}
      </ul>
      <div>
        <label htmlFor={`up-${itemId}`}>{full ? `Limite de ${limit} imagenes alcanzado` : "Subir imagen (JPG, PNG o WebP, hasta 5 MB)"}</label>
        <input id={`up-${itemId}`} ref={input} type="file" accept="image/png,image/jpeg,image/webp" disabled={full || pct !== null} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        {pct !== null && (
          <div role="status" aria-live="polite"><progress max={100} value={pct} aria-label="Progreso de subida" style={{ width: "100%" }} /> <small>{pct < 100 ? `Subiendo... ${pct}%` : "Procesando imagen..."}</small></div>
        )}
        {err && <small className="err" role="alert">{err}</small>}
      </div>
    </div>
  );
}
