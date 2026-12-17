import QRCode from "qrcode";
import { ICON_SVG } from "./qricons.ts";
import { normalizeQr, type QrStyle } from "./qrstyle.ts";
import { luminance } from "./color.ts";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const CELL = 10, QUIET = 4;

/** Pure SVG renderer. EC level H; the centre emblem covers at most ~20% of the code's side (4% of its area). */
export function renderQrSvg(url: string, styleIn: Partial<QrStyle>, opts: { logoDataUri?: string } = {}): string {
  const s = normalizeQr(styleIn);
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = qr.modules.size, get = (r: number, c: number) => !!qr.modules.get(r, c);
  const side = (n + 2 * QUIET) * CELL;
  const inFinder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  let body = "";
  // data modules
  let path = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!get(r, c) || inFinder(r, c)) continue;
    const x = (c + QUIET) * CELL, y = (r + QUIET) * CELL;
    if (s.dots === "square") path += `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
    else if (s.dots === "rounded") body += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3.500"/>`;
    else body += `<circle cx="${x + 5}" cy="${y + 5}" r="5.0"/>`;
  }
  if (path) body += `<path d="${path}"/>`;
  // finder patterns
  for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = (fc + QUIET) * CELL, y = (fr + QUIET) * CELL, w = 7 * CELL;
    if (s.corners === "circle") {
      body += `<path fill-rule="evenodd" d="M${x + w / 2} ${y}a${w / 2} ${w / 2} 0 1 0 .01 0zM${x + w / 2} ${y + CELL}a${w / 2 - CELL} ${w / 2 - CELL} 0 1 1-.01 0z"/><circle cx="${x + w / 2}" cy="${y + w / 2}" r="${1.5 * CELL}"/>`;
    } else {
      const ro = s.corners === "rounded" ? 2.2 * CELL : 0, ri = s.corners === "rounded" ? 1.2 * CELL : 0, rc = s.corners === "rounded" ? 0.8 * CELL : 0;
      const rr = (px: number, py: number, pw: number, r: number) => `M${px + r} ${py}h${pw - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${pw - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${pw - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${pw - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;
      body += `<path fill-rule="evenodd" d="${rr(x, y, w, ro)}${rr(x + CELL, y + CELL, w - 2 * CELL, ri)}"/><path d="${rr(x + 2 * CELL, y + 2 * CELL, 3 * CELL, rc)}"/>`;
    }
  }
  let inner = `<g fill="${s.fg}">${body}</g>`;
  // centre emblem
  if (s.icon !== "none") {
    const frac = s.iconSize === "m" ? 0.2 : 0.14;
    const cw = Math.round((n * frac) / 2) * 2 * CELL + 0 || 2 * CELL; // even number of modules, so it is centred on the grid
    const cx = side / 2, cy = side / 2, pad = CELL * 0.6, box = cw + 2 * pad;
    let art = "";
    if (s.icon === "logo") { if (opts.logoDataUri) art = `<image href="${opts.logoDataUri}" x="${cx - cw / 2}" y="${cy - cw / 2}" width="${cw}" height="${cw}" preserveAspectRatio="xMidYMid meet"/>`; }
    else art = `<g transform="translate(${cx - cw / 2} ${cy - cw / 2}) scale(${cw / 24})">${ICON_SVG[s.icon].replaceAll("CUR", s.fg)}</g>`;
    if (art) inner += `<rect x="${cx - box / 2}" y="${cy - box / 2}" width="${box}" height="${box}" rx="${CELL}" fill="${s.bg}"/>${art}`;
  }
  // frame + caption
  if (s.frame === "none") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${side}" height="${side}"><rect width="${side}" height="${side}" fill="${s.bg}"/>${inner}</svg>`;
  }
  const P = 24, bar = 76, top = s.frame === "banner";
  const barH = s.caption ? bar : 0;
  const qy = top ? P + barH : P;
  const by = top ? P : P + side + 6;
  const textFill = luminance(s.fg) < 0.45 ? s.bg : "#000000";
  const bgBar = s.caption ? `<rect x="${P}" y="${by}" width="${side}" height="${barH - 6}" rx="14" fill="${s.fg}"/>` : "";
  const lab = s.caption ? `<text x="${P + side / 2}" y="${by + (barH - 6) / 2 + 12}" text-anchor="middle" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-weight="700" font-size="34" fill="${textFill}">${esc(s.caption)}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side + 2 * P} ${side + 2 * P + barH}" width="${side + 2 * P}" height="${side + 2 * P + barH}"><rect width="${side + 2 * P}" height="${side + 2 * P + barH}" rx="28" fill="${s.bg}"/><rect x="5" y="5" width="${side + 2 * P - 10}" height="${side + 2 * P + barH - 10}" rx="24" fill="none" stroke="${s.fg}" stroke-width="8"/><g transform="translate(${P} ${qy})">${inner}</g>${bgBar}${lab}</svg>`;
}
