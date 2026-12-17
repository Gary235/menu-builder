/**
 * Curated type system: 5 self-hosted OFL families, each with a clear role.
 *   Playfair Display = display serif | Inter = clean sans | Caveat = script accent | Bebas Neue = poster/condensed | Courier Prime = typewriter mono
 * A "font" choice is a pairing of a heading family and a body family. The same files are embedded in the PDF.
 */
export type FamilyId = "playfair" | "inter" | "caveat" | "bebas" | "courier";
export type FontDef = { id: string; label: string; head: FamilyId; body: FamilyId; css: string; headCss: string };
export const FAMILY_CSS: Record<FamilyId, string> = {
  playfair: "'Playfair Display', Georgia, 'Times New Roman', serif",
  inter: "'Inter', system-ui, 'Segoe UI', Arial, sans-serif",
  caveat: "'Caveat', 'Segoe Script', 'Bradley Hand', cursive",
  bebas: "'Bebas Neue', Impact, 'Arial Narrow', sans-serif",
  courier: "'Courier Prime', 'Courier New', monospace",
};
const pair = (id: string, label: string, head: FamilyId, body: FamilyId): FontDef => ({ id, label, head, body, css: FAMILY_CSS[body], headCss: FAMILY_CSS[head] });
export const FONTS: FontDef[] = [
  pair("serif", "Serif elegante (Playfair Display)", "playfair", "playfair"),
  pair("sans", "Sans limpia (Inter)", "inter", "inter"),
  pair("script", "Manuscrita (Caveat + Inter)", "caveat", "inter"),
  pair("poster", "Cartel (Bebas Neue + Inter)", "bebas", "inter"),
  pair("mono", "Maquina de escribir (Courier Prime)", "courier", "courier"),
];
/** Fonts removed from the picker map to the nearest remaining one. */
export const LEGACY_FONTS: Record<string, string> = { playfair: "serif", lora: "serif", dmserif: "serif", inter: "sans", montserrat: "sans", courier: "mono", caveat: "script", bebas: "poster" };
export const fontById = (id: string) => FONTS.find((f) => f.id === id) ?? FONTS.find((f) => f.id === LEGACY_FONTS[id]) ?? FONTS[0];
/** woff2 files per family (served from /fonts) */
export const FAMILY_FILES: Record<FamilyId, string[]> = {
  playfair: ["playfair-display.woff2"], inter: ["inter.woff2"], caveat: ["caveat.woff2"], bebas: ["bebas-neue.woff2"], courier: ["courier-prime-400.woff2", "courier-prime-700.woff2"],
};

export type TemplateId = "clasico" | "moderno" | "rustico" | "pizarra" | "minimal" | "diner" | "mediterraneo" | "callejero";
export type TemplateDef = {
  id: TemplateId;
  name: string;
  description: string;
  font: string; primary: string; accent: string;
  /** page colour of the public menu and the PDF; dark ones get lightened brand colours for legibility */
  paper: string; dark?: boolean;
};

export const TEMPLATES: TemplateDef[] = [
  { id: "clasico", name: "Clasico", description: "Elegante, centrado, con lineas punteadas. Ideal para restaurante y parrilla.", font: "serif", primary: "#7a1f2b", accent: "#c9a24b", paper: "#fffdf8" },
  { id: "moderno", name: "Moderno", description: "Tarjetas limpias con fotos grandes y botones de categoria. Ideal para cafe y bar.", font: "sans", primary: "#0f766e", accent: "#f59e0b", paper: "#f4f6f8" },
  { id: "rustico", name: "Rustico", description: "Cabecera de color, tipografia calida y dos columnas en pantallas grandes. Ideal para pizzeria y cerveceria.", font: "serif", primary: "#8a4b14", accent: "#2f5d3a", paper: "#fbf5ea" },
  { id: "pizarra", name: "Pizarra", description: "Pizarron de bistro: fondo oscuro, trazos de tiza y titulos a mano. Ideal para bistro y vinoteca.", font: "script", primary: "#e8d9b0", accent: "#f2a65a", paper: "#232a2b", dark: true },
  { id: "minimal", name: "Minimal", description: "Mucho aire, lineas finas y precios alineados. Ideal para cafeteria de autor y brunch.", font: "sans", primary: "#1f2933", accent: "#c2410c", paper: "#ffffff" },
  { id: "diner", name: "Diner", description: "Ticket de comanda vintage con bordes de papel y etiquetas negras. Ideal para minutas y hamburgueserias.", font: "mono", primary: "#b32020", accent: "#1f1a17", paper: "#f7f1e1" },
  { id: "mediterraneo", name: "Mediterraneo", description: "Guardas de azulejo, cal blanca y tonos del mar. Ideal para cocina de mar y tapas.", font: "serif", primary: "#1d4e89", accent: "#e09f3e", paper: "#fbfaf6" },
  { id: "callejero", name: "Callejero", description: "Tipografia gigante, bloques de color y precios en chapa. Ideal para comida al paso y food trucks.", font: "poster", primary: "#e63946", accent: "#ffd166", paper: "#fff8e7" },
];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
