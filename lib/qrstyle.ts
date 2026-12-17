// Client-safe: QR style model, normalisation and risk heuristics (no heavy deps).
import { contrast, luminance } from "./color.ts";

export const QR_ICONS = [
  { id: "cubiertos", label: "Tenedor y cuchillo" },
  { id: "cafe", label: "Taza de cafe" },
  { id: "pizza", label: "Pizza" },
  { id: "aji", label: "Aji" },
  { id: "vino", label: "Copa de vino" },
  { id: "hamburguesa", label: "Hamburguesa" },
  { id: "cerveza", label: "Cerveza" },
  { id: "helado", label: "Helado" },
] as const;
export type QrIconId = (typeof QR_ICONS)[number]["id"];

export type QrStyle = {
  fg: string; bg: string;
  dots: "square" | "rounded" | "dots";
  corners: "square" | "rounded" | "circle";
  frame: "none" | "box" | "banner";
  caption: string;
  icon: "none" | "logo" | QrIconId;
  iconSize: "s" | "m";
};
export const DEFAULT_QR: QrStyle = { fg: "#000000", bg: "#ffffff", dots: "square", corners: "square", frame: "none", caption: "Escanea el menu", icon: "none", iconSize: "s" };

const HEX = /^#[0-9a-fA-F]{6}$/;
export function normalizeQr(x: Partial<QrStyle> | null | undefined): QrStyle {
  const o = x ?? {};
  const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
  return {
    fg: HEX.test(String(o.fg)) ? String(o.fg).toLowerCase() : DEFAULT_QR.fg,
    bg: HEX.test(String(o.bg)) ? String(o.bg).toLowerCase() : DEFAULT_QR.bg,
    dots: pick(o.dots, ["square", "rounded", "dots"], "square"),
    corners: pick(o.corners, ["square", "rounded", "circle"], "square"),
    frame: pick(o.frame, ["none", "box", "banner"], "none"),
    caption: String(o.caption ?? DEFAULT_QR.caption).replace(/[\u0000-\u001f<>]/g, "").slice(0, 28),
    icon: pick(o.icon, ["none", "logo", ...QR_ICONS.map((i) => i.id)] as const, "none") as QrStyle["icon"],
    iconSize: pick(o.iconSize, ["s", "m"], "s"),
  };
}
export function parseQr(json: string | null | undefined): QrStyle {
  try { return normalizeQr(json ? JSON.parse(json) : null); } catch { return { ...DEFAULT_QR }; }
}

export type QrRisk = { level: "warn" | "bad"; text: string };
export function qrRisks(s: QrStyle, hasLogo: boolean): QrRisk[] {
  const out: QrRisk[] = [];
  const c = contrast(s.fg, s.bg);
  if (c < 3) out.push({ level: "bad", text: `Contraste muy bajo (${c.toFixed(1)}:1). Muchos celulares no van a poder leerlo. Usa un color de codigo mucho mas oscuro que el fondo.` });
  else if (c < 4.5) out.push({ level: "warn", text: `Contraste justo (${c.toFixed(1)}:1). Probalo con varios celulares antes de imprimir.` });
  if (luminance(s.fg) > luminance(s.bg)) out.push({ level: "warn", text: "Codigo claro sobre fondo oscuro (invertido): algunos lectores no lo reconocen." });
  if (s.icon === "logo" && !hasLogo) out.push({ level: "bad", text: "Elegiste el logo pero todavia no subiste uno (pestana Diseno)." });
  if (s.icon !== "none" && s.iconSize === "m" && s.dots !== "square") out.push({ level: "warn", text: "Centro grande con puntos redondeados: es la combinacion mas dificil de leer. Usa centro chico o puntos cuadrados." });
  if (s.dots === "dots" && c < 7) out.push({ level: "warn", text: "Los puntos sueltos necesitan mucho contraste para leerse bien." });
  return out;
}
