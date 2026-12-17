export type Rounding = "none" | "1" | "10" | "50" | "100";
export type Mode = "percent" | "amount";

export function roundPrice(value: number, rounding: Rounding): number {
  const step = rounding === "none" ? 1 : Number(rounding);
  return Math.max(0, Math.round(Math.round(value) / step) * step);
}

/** mode percent: +8 => x1.08 ; mode amount: +500 pesos. Result is whole pesos. */
export function newPrice(old: number, mode: Mode, value: number, rounding: Rounding): number {
  const raw = mode === "percent" ? old * (1 + value / 100) : old + value;
  return roundPrice(raw, rounding);
}

export function formatPrice(n: number, currency = "ARS"): string {
  const s = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n);
  return currency === "ARS" ? `$${s}` : `${currency} ${s}`;
}
