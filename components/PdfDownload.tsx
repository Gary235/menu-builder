"use client";
import { useState } from "react";
import DownloadLink from "./DownloadLink";

export default function PdfDownload({ slug, hasImages, hasNutrition }: { slug: string; hasImages: boolean; hasNutrition: boolean }) {
  const [images, setImages] = useState(false), [codes, setCodes] = useState(true), [appendix, setAppendix] = useState(false);
  const qs = `images=${images ? 1 : 0}&codes=${codes ? 1 : 0}&appendix=${appendix ? 1 : 0}`;
  return (
    <div className="stack">
      <fieldset className="chips"><legend>Que incluir en el PDF</legend>
        <label className="chip"><input type="checkbox" checked={images} disabled={!hasImages} onChange={(e) => setImages(e.target.checked)} /><span>Miniatura de portada{hasImages ? "" : " (todavia no cargaste imagenes)"}</span></label>
        <label className="chip"><input type="checkbox" checked={codes} onChange={(e) => setCodes(e.target.checked)} /><span>Alergenos y etiquetas (codigos GL, LA, V...)</span></label>
        <label className="chip"><input type="checkbox" checked={appendix} disabled={!hasNutrition} onChange={(e) => setAppendix(e.target.checked)} /><span>Anexo con tabla nutricional{hasNutrition ? "" : " (sin datos cargados)"}</span></label>
      </fieldset>
      <div className="actions">
        <DownloadLink className="btn primary" href={`/m/${slug}/pdf?download=1&${qs}`} what="la carta (PDF)">Descargar PDF de la carta</DownloadLink>
        <a className="btn" href={`/m/${slug}/pdf?${qs}`} target="_blank" rel="noopener">Ver PDF (otra pestana)</a>
      </div>
    </div>
  );
}
