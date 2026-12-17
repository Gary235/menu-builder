// Licence-free placeholder food illustrations generated from plain SVG shapes (our own artwork, CC0).
export type Kind = "grill" | "pastry" | "drink" | "salad" | "cheese";
const bg = (c1: string, c2: string) => `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="900" height="700" fill="url(#g)"/>`;
const plate = `<ellipse cx="450" cy="370" rx="330" ry="250" fill="#f7f1e4"/><ellipse cx="450" cy="370" rx="270" ry="198" fill="#fffdf7" stroke="#e5dcc6" stroke-width="6"/>`;
const SHAPES: Record<Kind, (v: number) => string> = {
  grill: (v) => `${plate}<path d="M250 380c10-90 120-150 230-135 100 14 190 70 175 150-15 90-140 115-260 105-110-9-155-45-145-120z" fill="${["#8a3b1e", "#7a3118", "#9b4a26"][v % 3]}"/><path d="M320 330l140 110M380 300l150 120M450 290l140 100" stroke="#3e1a0b" stroke-width="16" stroke-linecap="round" opacity=".55"/><circle cx="640" cy="470" r="38" fill="#6b9a3a"/><circle cx="600" cy="500" r="26" fill="#86b34c"/>`,
  pastry: (v) => `${plate}<path d="M260 400c0-110 90-170 190-170s190 60 190 170z" fill="${["#d99a45", "#c98532", "#e0a95a"][v % 3]}"/><path d="M300 380c20-20 40-20 60 0M420 360c20-20 40-20 60 0M540 380c20-20 40-20 60 0" stroke="#a96a22" stroke-width="12" fill="none" stroke-linecap="round"/><ellipse cx="450" cy="405" rx="190" ry="26" fill="#b87626"/>`,
  drink: (v) => `<rect x="320" y="150" width="260" height="420" rx="30" fill="#fff9" stroke="#fff" stroke-width="8"/><rect x="332" y="${240 + v * 20}" width="236" height="${318 - v * 20}" rx="22" fill="${["#c98a1b", "#7a1f2b", "#d8b13a"][v % 3]}"/><rect x="332" y="150" width="236" height="${90 + v * 20}" rx="22" fill="#fff"/><circle cx="380" cy="320" r="10" fill="#fff6"/><circle cx="500" cy="420" r="14" fill="#fff6"/><circle cx="420" cy="480" r="8" fill="#fff6"/>`,
  salad: (v) => `${plate}${["#5c8a3a", "#6f9b47", "#4d7a30"].map((c, k) => `<ellipse cx="${360 + k * 90}" cy="${360 + (k % 2) * 30}" rx="90" ry="55" fill="${c}" transform="rotate(${-20 + k * 20 + v * 5} ${360 + k * 90} 370)"/>`).join("")}<circle cx="420" cy="330" r="34" fill="#d63b2a"/><circle cx="520" cy="400" r="30" fill="#e05a3a"/><circle cx="360" cy="420" r="22" fill="#f1d36b"/>`,
  cheese: (v) => `${plate}<path d="M280 430 450 250l170 180z" fill="${["#e9b93a", "#f0c64f", "#dca82a"][v % 3]}"/><ellipse cx="450" cy="430" rx="170" ry="34" fill="#c9962a"/><circle cx="420" cy="360" r="18" fill="#c9962a"/><circle cx="490" cy="400" r="14" fill="#c9962a"/><circle cx="450" cy="300" r="10" fill="#c9962a"/>`,
};
const BG: [string, string][] = [["#f3d9a8", "#e9b779"], ["#cfe3c5", "#9fc48f"], ["#f1c9b8", "#e3977e"], ["#d6dcec", "#aab7d6"]];
export function placeholderSvg(kind: Kind, variant = 0): string {
  const [a, b] = BG[(variant + kind.length) % BG.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700" viewBox="0 0 900 700">${bg(a, b)}${SHAPES[kind](variant)}</svg>`;
}
