import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import jsQR from "jsqr";
import { renderQrSvg } from "./qrrender.ts";
import { qrRisks, type QrRisk, type QrStyle } from "./qrstyle.ts";

export type QrVerdict = { ok: boolean; decoded: string | null; risks: QrRisk[]; message: string };

/** Uploaded logos only (png/jpg/webp), inlined as a data URI so SVG/PNG/PDF exports are self-contained. */
export function logoDataUri(logoUrl: string, dataDir: string): string | undefined {
  const m = /^\/uploads\/([a-f0-9]{24})\.(png|jpg|webp)$/.exec(logoUrl);
  if (!m) return undefined;
  try {
    const buf = fs.readFileSync(path.join(dataDir, "uploads", `${m[1]}.${m[2]}`));
    return `data:image/${m[2] === "jpg" ? "jpeg" : m[2]};base64,${buf.toString("base64")}`;
  } catch { return undefined; }
}

export async function qrPng(svg: string, size: number): Promise<Buffer> {
  return sharp(Buffer.from(svg), { density: 300 }).resize({ width: size, height: size, fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).png().toBuffer();
}

/** Render the code, rasterise it and decode it again. true only when it reads back as `url`. */
export async function decodeQr(svg: string, size = 900): Promise<string | null> {
  const { data, info } = await sharp(Buffer.from(svg), { density: 300 }).resize({ width: size, height: size, fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null;
}

export async function verifyQrRoundtrip(url: string, style: QrStyle, logoUrl: string, dataDir = process.env.DATA_DIR || "./data"): Promise<QrVerdict> {
  const logo = logoDataUri(logoUrl, path.resolve(dataDir));
  const risks = qrRisks(style, !!logo);
  const svg = renderQrSvg(url, style, { logoDataUri: logo });
  const decoded = await decodeQr(svg);
  const ok = decoded === url;
  return { ok, decoded, risks, message: ok ? "Verificado: el codigo se lee y apunta a tu carta." : "No pudimos leer este codigo en la prueba automatica. Cambia colores o estilo antes de imprimir." };
}
