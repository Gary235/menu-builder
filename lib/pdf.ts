import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { Item, MenuData } from "./db.ts";
import { DATA_DIR } from "./db.ts";
import { formatPrice } from "./pricing.ts";
import { fontById, templateById, type FamilyId, type TemplateId } from "./templates.ts";
import { ALLERGENS, ALLERGEN_IDS, DIETS, DIET_IDS, DISCLAIMER, NUTRIENTS, fmtNum, hasNutrition, parseList, parseNutrition } from "./nutrition.ts";
import { contrast, readableOn } from "./color.ts";

function loadLogo(url: string): Buffer | null {
  const m = /^\/uploads\/([a-f0-9]{24}\.(png|jpg))$/.exec(url);
  if (!m) return null; // remote and webp logos are not embedded in the PDF
  try { return fs.readFileSync(path.join(DATA_DIR, "uploads", m[1])); } catch { return null; }
}

export type PdfOptions = { images?: boolean; codes?: boolean; appendix?: boolean };
export type Placement = { page: number; col: number; kind: "heading" | "item" | "row"; cat: string; name: string; y: number; h: number; cont: boolean };
export type PdfResult = { buffer: Buffer; pages: number; placements: Placement[]; bottom: number };

type Theme = { cols: number; text: string; muted: string; leader: "dots" | "none" | "dash" };
const THEMES: Record<TemplateId, Theme> = {
  clasico: { cols: 1, text: "#1f1a17", muted: "#6b6358", leader: "dots" },
  moderno: { cols: 1, text: "#111827", muted: "#6b7280", leader: "none" },
  rustico: { cols: 2, text: "#1f1a17", muted: "#6b6358", leader: "none" },
  pizarra: { cols: 1, text: "#f2efe6", muted: "#b9b6aa", leader: "dots" },
  minimal: { cols: 1, text: "#111111", muted: "#6b7280", leader: "none" },
  diner: { cols: 1, text: "#1f1a17", muted: "#5b5348", leader: "dash" },
  mediterraneo: { cols: 1, text: "#14243b", muted: "#55657a", leader: "dots" },
  callejero: { cols: 1, text: "#1b1b1b", muted: "#555555", leader: "none" },
};

const W = 595.28, H = 841.89, M = 48;
const FONT_FILES: Record<FamilyId, { r: string; b: string }> = {
  playfair: { r: "PlayfairDisplay-Regular.ttf", b: "PlayfairDisplay-Bold.ttf" }, inter: { r: "Inter-Regular.ttf", b: "Inter-Bold.ttf" },
  caveat: { r: "Caveat-Regular.ttf", b: "Caveat-Bold.ttf" }, bebas: { r: "BebasNeue-Regular.ttf", b: "BebasNeue-Regular.ttf" }, courier: { r: "CourierPrime-Regular.ttf", b: "CourierPrime-Bold.ttf" },
};
const FONT_DIR = path.resolve(process.cwd(), "assets", "fonts", "pdf");
const TH = 40; // thumbnail size in points
const onColor = (bg: string) => (contrast("#ffffff", bg) >= contrast("#111111", bg) ? "#ffffff" : "#111111");

export function renderMenuPdf(menu: MenuData, opts: PdfOptions = {}): Promise<Buffer> {
  return layoutMenuPdf(menu, opts).then((r) => r.buffer);
}

/** Lays the menu out on A4 pages and reports every placement so tests can assert pagination rules. */
export function layoutMenuPdf(menu: MenuData, opts: PdfOptions = {}): Promise<PdfResult> {
  const o = { images: false, codes: true, appendix: false, ...opts };
  return new Promise((resolve, reject) => {
    const r = menu.restaurant;
    const f = fontById(r.font);
    const t = templateById(r.template);
    const tpl = t.id;
    const th = THEMES[tpl];
    const paper = t.paper;
    const P = readableOn(r.primary_color, paper, tpl === "minimal" || tpl === "moderno" ? 3 : 4.5); // brand colour readable on this paper
    const A = readableOn(r.accent_color, paper, 3);
    const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, info: { Title: `${r.name} - Carta`, Author: r.name } });
    // Embedded OFL fonts (same files families as the web menu): HB heading bold, BR body regular, BB body bold
    doc.registerFont("HB", path.join(FONT_DIR, FONT_FILES[f.head].b));
    doc.registerFont("BR", path.join(FONT_DIR, FONT_FILES[f.body].r));
    doc.registerFont("BB", path.join(FONT_DIR, FONT_FILES[f.body].b));
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("error", reject);

    const cols = th.cols, gap = 28;
    const colW = (W - 2 * M - gap * (cols - 1)) / cols;
    const allItems = menu.categories.flatMap((c) => c.items.filter((i) => i.available));
    const codesOf = (i: Item) => [...DIETS.filter((d) => parseList(i.diets, DIET_IDS).includes(d.id)), ...ALLERGENS.filter((a) => parseList(i.allergens, ALLERGEN_IDS).includes(a.id))];
    const used = o.codes ? [...DIETS, ...ALLERGENS].filter((x) => allItems.some((i) => codesOf(i).some((c) => c.id === x.id))) : [];
    const FOOT = used.length ? 46 : 30;
    const bottom = H - M - FOOT;
    let page = 0, col = 0, y = M, top = M;
    const placements: Placement[] = [];

    // ---- page decoration (repeated on every page) ----
    const decorate = () => {
      if (tpl === "pizarra") {
        doc.rect(0, 0, W, H).fill(paper);
        doc.rect(14, 14, W - 28, H - 28).lineWidth(1.5).strokeColor("#e8e2d0").strokeOpacity(0.55).stroke().strokeOpacity(1);
        doc.rect(20, 20, W - 40, H - 40).lineWidth(0.5).strokeColor("#e8e2d0").strokeOpacity(0.3).stroke().strokeOpacity(1);
      } else if (paper !== "#ffffff") doc.rect(0, 0, W, H).fill(paper);
      if (tpl === "diner") {
        doc.rect(24, 24, W - 48, H - 48).lineWidth(0.8).dash(3, { space: 3 }).strokeColor(th.text).stroke().undash();
      } else if (tpl === "mediterraneo") {
        const s = 10; for (let x = 0; x < W; x += s) doc.rect(x, H - s, s, s).fill(Math.floor(x / s) % 2 ? A : P);
        for (let x = 0; x < W; x += s) doc.rect(x, 0, s, s).fill(Math.floor(x / s) % 2 ? P : A);
      } else if (tpl === "callejero") {
        doc.rect(0, H - 14, W, 14).fill(P); doc.rect(0, H - 14, W * 0.3, 14).fill(A);
      } else if (tpl === "minimal") {
        doc.rect(M, 28, 24, 2).fill(A);
      }
    };
    decorate();
    doc.on("pageAdded", () => { page++; decorate(); });

    // ---- first-page header ----
    const logo = loadLogo(r.logo_url);
    const img = (x: number, yy: number, size: number) => { if (logo) { try { doc.image(logo, x, yy, { fit: [size, size] }); return true; } catch { /* bad image: skip */ } } return false; };
    if (tpl === "rustico") {
      doc.rect(0, 0, W, 120).fill(r.primary_color);
      doc.fillColor(onColor(r.primary_color)).font("HB").fontSize(30).text(r.name, M, 36, { width: W - 2 * M - (logo ? 70 : 0) });
      if (r.tagline) doc.font("BR").fontSize(12).fillColor(onColor(r.primary_color)).opacity(0.85).text(r.tagline, M, doc.y + 4, { width: W - 2 * M }).opacity(1);
      img(W - M - 60, 28, 60);
      doc.rect(0, 120, W, 5).fill(r.accent_color);
      y = 150;
    } else if (tpl === "moderno") {
      let x = M; if (img(M, M, 56)) x = M + 70;
      doc.fillColor(P).font("HB").fontSize(28).text(r.name, x, M, { width: W - M - x });
      if (r.tagline) doc.fillColor(th.muted).font("BR").fontSize(11).text(r.tagline, x, doc.y + 2, { width: W - M - x });
      y = Math.max(doc.y, M + 56) + 10;
      doc.rect(M, y, W - 2 * M, 3).fill(r.accent_color); y += 22;
    } else if (tpl === "minimal") {
      y = 56; let x = M; if (img(M, y, 44)) x = M + 58;
      doc.fillColor(th.text).font("HB").fontSize(24).text(r.name, x, y, { width: W - M - x });
      if (r.tagline) doc.fillColor(th.muted).font("BR").fontSize(10).text(r.tagline, x, doc.y + 2, { width: W - M - x });
      y = Math.max(doc.y, y + 44) + 10; doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.5).strokeColor("#c9ced6").stroke(); y += 22;
    } else if (tpl === "diner") {
      y = 54; if (img(W / 2 - 28, y, 56)) y += 64;
      doc.fillColor(P).font("HB").fontSize(30).text(r.name.toUpperCase(), M, y, { width: W - 2 * M, align: "center", characterSpacing: 2 });
      if (r.tagline) doc.fillColor(th.muted).font("BR").fontSize(10).text(r.tagline, M, doc.y + 2, { width: W - 2 * M, align: "center" });
      y = doc.y + 8; doc.moveTo(M, y).lineTo(W - M, y).lineWidth(1).dash(5, { space: 3 }).strokeColor(th.text).stroke().undash();
      doc.font("BR").fontSize(8).fillColor(th.muted).text("COMANDA - CARTA DEL DIA", M, y + 6, { width: W - 2 * M, align: "center", characterSpacing: 2 }); y += 30;
    } else if (tpl === "mediterraneo") {
      y = 44; if (img(W / 2 - 30, y, 60)) y += 70;
      doc.fillColor(P).font("HB").fontSize(32).text(r.name, M, y, { width: W - 2 * M, align: "center" });
      if (r.tagline) doc.fillColor(th.muted).font("BR").fontSize(12).text(r.tagline, M, doc.y + 2, { width: W - 2 * M, align: "center" });
      y = doc.y + 12; for (let i = 0; i < 9; i++) doc.rect(W / 2 - 45 + i * 10, y, 8, 8).fill(i % 2 ? A : P); y += 28;
    } else if (tpl === "callejero") {
      const hh = 130; doc.rect(0, 0, W, hh).fill(P); doc.polygon([0, hh], [W, hh - 22], [W, hh + 8], [0, hh + 8]).fill(A);
      let x = M; if (logo) { try { doc.image(logo, M, 30, { fit: [70, 70] }); x = M + 86; } catch { /* skip */ } }
      doc.fillColor(onColor(P)).font("HB").fontSize(40).text(r.name.toUpperCase(), x, 34, { width: W - M - x, characterSpacing: 1 });
      if (r.tagline) doc.font("BR").fontSize(12).fillColor(onColor(P)).text(r.tagline, x, doc.y + 2, { width: W - M - x });
      y = hh + 34;
    } else if (tpl === "pizarra") {
      y = 54; if (img(W / 2 - 28, y, 56)) y += 64;
      doc.fillColor(P).font("HB").fontSize(34).text(r.name, M, y, { width: W - 2 * M, align: "center" });
      if (r.tagline) doc.fillColor(th.muted).font("BR").fontSize(13).text(r.tagline, M, doc.y + 2, { width: W - 2 * M, align: "center" });
      y = doc.y + 10; doc.moveTo(W / 2 - 70, y).lineTo(W / 2 + 70, y).lineWidth(1).dash(4, { space: 3 }).strokeColor(A).stroke().undash(); y += 26;
    } else { // clasico
      if (img(W / 2 - 30, M, 60)) y = M + 70;
      doc.fillColor(P).font("HB").fontSize(32).text(r.name, M, y, { width: W - 2 * M, align: "center" });
      if (r.tagline) doc.fillColor(th.muted).font("BR").fontSize(12).text(r.tagline, M, doc.y + 2, { width: W - 2 * M, align: "center" });
      y = doc.y + 10; doc.moveTo(W / 2 - 60, y).lineTo(W / 2 + 60, y).lineWidth(1.5).strokeColor(r.accent_color).stroke(); y += 24;
    }
    top = y;

    // ---- measuring ----
    const xOf = () => M + col * (colW + gap);
    const headFontSize = tpl === "callejero" ? 18 : tpl === "minimal" ? 10 : 14;
    const headLabel = (name: string, cont: boolean) => {
      const n = cont ? `${name} (cont.)` : name;
      return tpl === "clasico" || tpl === "diner" || tpl === "minimal" || tpl === "callejero" || tpl === "pizarra" ? n.toUpperCase() : n;
    };
    const headH = (name: string, cont: boolean): number => {
      doc.font("HB").fontSize(headFontSize);
      const inner = tpl === "moderno" || tpl === "mediterraneo" ? colW - 20 : tpl === "diner" || tpl === "callejero" ? colW - 20 : colW;
      const hh = doc.heightOfString(headLabel(name, cont), { width: inner, characterSpacing: tpl === "clasico" || tpl === "diner" ? 2 : 0 });
      const pad = tpl === "diner" || tpl === "callejero" ? 12 : tpl === "clasico" ? 16 : tpl === "minimal" ? 12 : 12;
      return hh + pad + 10;
    };
    const itemFontSize = tpl === "callejero" ? 13 : 11;
    const thumbCache = new Map<string, Buffer | null>();
    const thumbOf = (i: Item): Buffer | null => {
      if (!o.images || !i.images?.[0]) return null;
      const id = i.images[0].file;
      if (!thumbCache.has(id)) { try { thumbCache.set(id, fs.readFileSync(path.join(DATA_DIR, "uploads", `${id}-pdf.jpg`))); } catch { thumbCache.set(id, null); } }
      return thumbCache.get(id) ?? null;
    };
    const codeText = (i: Item) => (o.codes ? codesOf(i).map((c) => c.code).join(" ") : "");
    const itemH = (i: Item): number => {
      const priceStr = formatPrice(i.price, r.currency);
      const off = thumbOf(i) ? TH + 8 : 0;
      doc.font("BB").fontSize(itemFontSize);
      const pw = doc.widthOfString(priceStr) + (tpl === "callejero" ? 16 : 0);
      const nh = doc.heightOfString(i.name, { width: colW - off - pw - 12 });
      let dh = 0;
      if (i.description) { doc.font("BR").fontSize(9); dh = doc.heightOfString(i.description, { width: colW - off - 30 }) + 1; }
      const ch = codeText(i) ? 10 : 0;
      return Math.max(Math.max(nh, tpl === "callejero" ? 18 : 0) + dh + ch, off ? TH : 0) + 8;
    };

    const advance = () => {
      col++;
      if (col >= cols) { doc.addPage({ size: "A4", margin: 0 }); col = 0; top = M; }
      y = top;
    };

    // ---- drawing ----
    const drawHead = (name: string, cont: boolean) => {
      const x = xOf(), label = headLabel(name, cont), hh = headH(name, cont);
      doc.font("HB").fontSize(headFontSize);
      if (tpl === "clasico") {
        doc.fillColor(P).text(label, x, y, { width: colW, align: "center", characterSpacing: 2 });
        const ly = doc.y + 4; doc.moveTo(x + colW / 2 - 20, ly).lineTo(x + colW / 2 + 20, ly).lineWidth(1).strokeColor(r.accent_color).stroke();
      } else if (tpl === "moderno") {
        doc.rect(x, y, 5, 18).fill(r.accent_color); doc.fillColor(P).text(label, x + 14, y + 1, { width: colW - 14 });
      } else if (tpl === "rustico") {
        doc.fillColor(r.primary_color).text(label, x, y, { width: colW });
        const ly = doc.y + 2; doc.moveTo(x, ly).lineTo(x + colW, ly).lineWidth(1.2).strokeColor(r.primary_color).stroke();
      } else if (tpl === "pizarra") {
        doc.fillColor(A).text(label, x, y, { width: colW, align: "center", characterSpacing: 1.5 });
        const ly = doc.y + 4; doc.moveTo(x + colW / 2 - 40, ly).lineTo(x + colW / 2 + 40, ly).lineWidth(0.8).dash(2, { space: 2 }).strokeColor("#e8e2d0").stroke().undash();
      } else if (tpl === "minimal") {
        doc.fillColor(th.muted).text(label, x, y, { width: colW, characterSpacing: 2 });
        const ly = doc.y + 3; doc.moveTo(x, ly).lineTo(x + colW, ly).lineWidth(0.4).strokeColor("#c9ced6").stroke();
      } else if (tpl === "diner") {
        doc.rect(x, y - 3, colW, hh - 10).fill(th.text);
        doc.fillColor(paper).text(label, x + 10, y + 3, { width: colW - 20, characterSpacing: 2 });
      } else if (tpl === "mediterraneo") {
        for (let i = 0; i < 3; i++) doc.rect(x + i * 8, y + 3, 6, 6).fill(i % 2 ? A : P);
        doc.fillColor(P).text(label, x + 32, y, { width: colW - 32 });
        const ly = doc.y + 3; doc.moveTo(x, ly).lineTo(x + colW, ly).lineWidth(0.8).strokeColor(A).stroke();
      } else { // callejero
        doc.rect(x, y - 2, colW, hh - 10).fill(A); doc.rect(x, y - 2, 8, hh - 10).fill(P);
        doc.fillColor(onColor(A)).text(label, x + 18, y + 4, { width: colW - 28, characterSpacing: 1 });
      }
      y += hh;
    };

    const drawItem = (i: Item) => {
      const x = xOf(), priceStr = formatPrice(i.price, r.currency);
      const tb = thumbOf(i), off = tb ? TH + 8 : 0;
      if (tb) { try { doc.image(tb, x, y, { fit: [TH, TH] }); } catch { /* skip bad thumbnail */ } }
      doc.font("BB").fontSize(itemFontSize);
      const pad = tpl === "callejero" ? 16 : 0;
      const pw = doc.widthOfString(priceStr) + pad;
      const nameW = colW - off - pw - 12;
      doc.fillColor(th.text).text(i.name, x + off, y + (tpl === "callejero" ? 2 : 0), { width: nameW });
      const nameH = Math.max(doc.heightOfString(i.name, { width: nameW }), tpl === "callejero" ? 18 : 0);
      const nameEnd = x + off + Math.min(nameW, doc.widthOfString(i.name)) + 4;
      if (tpl === "callejero") {
        doc.roundedRect(x + colW - pw, y, pw, 18, 9).fill(P);
        doc.fillColor(onColor(P)).font("BB").fontSize(itemFontSize).text(priceStr, x + colW - pw, y + 3, { width: pw, align: "center", lineBreak: false });
      } else {
        doc.fillColor(tpl === "moderno" || tpl === "diner" || tpl === "mediterraneo" ? P : th.text).text(priceStr, x + colW - pw, y, { width: pw + 2, lineBreak: false });
      }
      if (th.leader !== "none") {
        const ly = y + 9;
        doc.save();
        if (th.leader === "dots") doc.dash(0.5, { space: 2.5 }); else doc.dash(3, { space: 2 });
        doc.moveTo(nameEnd, ly).lineTo(x + colW - pw - 6, ly).lineWidth(0.6).strokeColor(tpl === "pizarra" ? "#8a897f" : "#b9b0a2").stroke().undash().restore();
      }
      let ny = y + nameH;
      if (i.description) {
        doc.font("BR").fontSize(9).fillColor(th.muted).text(i.description, x + off, ny + 1, { width: colW - off - 30 });
        ny += doc.heightOfString(i.description, { width: colW - off - 30 }) + 1;
      }
      const ct = codeText(i);
      if (ct) doc.font("BB").fontSize(7.5).fillColor(tpl === "moderno" || tpl === "diner" || tpl === "mediterraneo" || tpl === "callejero" ? P : th.muted).text(ct, x + off, ny + 2, { width: colW - off - 30, lineBreak: false, characterSpacing: 0.6 });
    };

    for (const c of menu.categories) {
      const items = c.items.filter((i) => i.available);
      if (!items.length) continue;
      let idx = 0, cont = false;
      while (idx < items.length) {
        // keep heading with at least its first item (no orphan headings)
        const need = headH(c.name, cont) + itemH(items[idx]);
        if (y + need > bottom && y > top) advance();
        const hy = y, hh = headH(c.name, cont);
        drawHead(c.name, cont);
        placements.push({ page, col, kind: "heading", cat: c.name, name: c.name, y: hy, h: hh, cont });
        let placed = 0;
        while (idx < items.length) {
          const h = itemH(items[idx]);
          if (y + h > bottom && placed > 0) break; // items never split; continue in the next column/page
          placements.push({ page, col, kind: "item", cat: c.name, name: items[idx].name, y, h, cont });
          drawItem(items[idx]);
          y += h; idx++; placed++;
        }
        if (idx < items.length) { advance(); cont = true; }
      }
      y += 12;
    }

    // ---- optional nutrition appendix (table; header repeats, rows never split) ----
    const rowsAll = menu.categories.flatMap((c) => c.items.filter((i) => i.available).map((i) => ({ i, c: c.name, n: parseNutrition(i.nutrition) }))).filter((x) => hasNutrition(x.n));
    if (o.appendix && rowsAll.length) {
      doc.addPage({ size: "A4", margin: 0 }); col = 0; y = M;
      const cw = [142, 62, 34, 34, 34, 34, 34, 34, 30, 36]; const cx = cw.reduce<number[]>((a, w, k) => (a.push((a[k - 1] ?? M) + (cw[k - 1] ?? 0)), a), []);
      const heads = ["Producto", "Porcion", "kcal", "Prot", "Carb", "Azuc", "Grasa", "Sat", "Fibra", "Sodio"];
      const drawHeadRow = () => {
        doc.rect(M, y, W - 2 * M, 16).fill(tpl === "pizarra" ? "#3a4244" : P === "#ffffff" ? "#222" : P);
        doc.font("BB").fontSize(7.5).fillColor(tpl === "pizarra" ? "#f2efe6" : onColor(P));
        heads.forEach((h, k) => doc.text(h, cx[k] + 3, y + 4.5, { width: cw[k] - 6, align: k < 2 ? "left" : "right", lineBreak: false }));
        y += 18;
      };
      doc.font("HB").fontSize(18).fillColor(P).text("Informacion nutricional", M, y, { width: W - 2 * M }); y = doc.y + 4;
      doc.font("BR").fontSize(8).fillColor(th.muted).text(`${DISCLAIMER} Valores por porcion indicada. kcal: calorias; Prot: proteinas; Carb: carbohidratos; Azuc: azucares; Sat: grasas saturadas; sodio en mg, el resto en g.`, M, y, { width: W - 2 * M }); y = doc.y + 10;
      drawHeadRow();
      let zebra = false;
      for (const { i, c, n } of rowsAll) {
        doc.font("BB").fontSize(8);
        const rh = Math.max(16, doc.heightOfString(i.name, { width: cw[0] - 6 }) + 8, doc.font("BR").fontSize(8).heightOfString(n.serving ?? "", { width: cw[1] - 6 }) + 8);
        if (y + rh > bottom) { doc.addPage({ size: "A4", margin: 0 }); y = M; drawHeadRow(); }
        if (zebra) { doc.save().rect(M, y, W - 2 * M, rh).fillOpacity(tpl === "pizarra" ? 0.08 : 0.05).fill(tpl === "pizarra" ? "#ffffff" : "#000000").restore(); }
        zebra = !zebra;
        doc.font("BB").fontSize(8).fillColor(th.text).text(i.name, cx[0] + 3, y + 4, { width: cw[0] - 6 });
        doc.font("BR").fontSize(8).fillColor(th.muted).text(n.serving ?? "-", cx[1] + 3, y + 4, { width: cw[1] - 6 });
        NUTRIENTS.forEach((k, ki) => doc.font("BR").fontSize(8).fillColor(th.text).text(n[k.key] !== undefined ? fmtNum(n[k.key]!) : "-", cx[ki + 2] + 3, y + 4, { width: cw[ki + 2] - 6, align: "right", lineBreak: false }));
        placements.push({ page, col: 0, kind: "row", cat: c, name: i.name, y, h: rh, cont: false });
        y += rh;
      }
    }

    // ---- footer + page numbers on every page ----
    const range = doc.bufferedPageRange();
    const contact = [r.address, r.phone, r.instagram].filter(Boolean).join("   -   ");
    for (let p = 0; p < range.count; p++) {
      doc.switchToPage(range.start + p);
      const fy = H - FOOT - 8;
      doc.font("BR").fontSize(8.5).fillColor(th.muted);
      if (contact) doc.text(contact, M, fy, { width: W - 2 * M - 60, align: "left", lineBreak: false });
      if (used.length) doc.font("BR").fontSize(6.5).fillColor(th.muted).text(`Referencias: ${used.map((u) => `${u.code} ${u.label.toLowerCase()}`).join(" · ")}. ${DISCLAIMER}`, M, fy + 12, { width: W - 2 * M, height: 24, lineBreak: true });
      doc.text(`${p + 1} / ${range.count}`, W - M - 60, fy, { width: 60, align: "right", lineBreak: false });
    }
    doc.on("end", () => resolve({ buffer: Buffer.concat(chunks), pages: range.count, placements, bottom }));
    doc.end();
  });
}
