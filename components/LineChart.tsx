import type { Pt } from "@/lib/analytics";

export type Series = { name: string; color: string; dash?: string; pts: Pt[] };
export const PALETTE: { color: string; dash?: string }[] = [
  { color: "#c4301c" }, { color: "#1f4a35", dash: "7 4" }, { color: "#8a5a00", dash: "2 3" }, { color: "#1c1916", dash: "10 3 2 3" },
  { color: "#2b5d8a", dash: "5 5" }, { color: "#6b3a7a", dash: "1 4" },
];
const fmtDate = (t: number) => new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(t);

/** Dependency-free SVG step chart. Colour AND dash pattern encode each series; a data table is available below. */
export default function LineChart({ id, title, series, yFmt, ySuffix = "" }: { id: string; title: string; series: Series[]; yFmt: (v: number) => string; ySuffix?: string }) {
  const all = series.flatMap((s) => s.pts);
  if (!all.length) return <p className="muted">No hay datos para mostrar en este periodo.</p>;
  const W = 640, H = 300, L = 78, R = 16, T = 14, B = 38;
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0]));
  let y0 = Math.min(...all.map((p) => p[1]), ySuffix === "%" ? 0 : Infinity), y1 = Math.max(...all.map((p) => p[1]), ySuffix === "%" ? 0 : -Infinity);
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const pad = (y1 - y0) * 0.08; y0 -= pad; y1 += pad;
  const X = (t: number) => L + ((t - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const yt = Array.from({ length: 5 }, (_, i) => y0 + ((y1 - y0) * i) / 4);
  const xt = Array.from({ length: 3 }, (_, i) => x0 + ((x1 - x0) * i) / 3);
  const step = (pts: Pt[]) => pts.map((p, i) => (i === 0 ? `M${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}` : `H${X(p[0]).toFixed(1)}V${Y(p[1]).toFixed(1)}`)).join("");
  const line = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join("");
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t ${id}-d`}>
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{series.map((s) => `${s.name}: de ${yFmt(s.pts[0][1])}${ySuffix} a ${yFmt(s.pts[s.pts.length - 1][1])}${ySuffix}`).join(". ")}</desc>
        {yt.map((v, i) => <g key={i}><line className="grid" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{yFmt(v)}{ySuffix}</text></g>)}
        {ySuffix === "%" && y0 < 0 && y1 > 0 && <line className="axis" x1={L} x2={W - R} y1={Y(0)} y2={Y(0)} />}
        <line className="axis" x1={L} x2={L} y1={T} y2={H - B} /><line className="axis" x1={L} x2={W - R} y1={H - B} y2={H - B} />
        {xt.map((t, i) => <text key={i} x={X(t)} y={H - 8} textAnchor={i === 0 ? "start" : i === xt.length - 1 ? "end" : "middle"}>{fmtDate(t)}</text>)}
        {series.map((s) => (
          <g key={s.name}>
            <path d={s.name.startsWith("Referencia") ? line(s.pts) : step(s.pts)} fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dash} strokeLinejoin="round" />
            {s.pts.length < 40 && !s.name.startsWith("Referencia") && s.pts.map((p, i) => <circle key={i} cx={X(p[0])} cy={Y(p[1])} r={3} fill="#fffaf0" stroke={s.color} strokeWidth={1.8} />)}
          </g>
        ))}
      </svg>
      <ul className="legend" aria-label="Referencias del grafico">
        {series.map((s) => (
          <li key={s.name}><svg viewBox="0 0 28 10" aria-hidden="true"><line x1="0" x2="28" y1="5" y2="5" stroke={s.color} strokeWidth="3" strokeDasharray={s.dash} /></svg>{s.name}</li>
        ))}
      </ul>
      <details className="data"><summary>Ver datos en tabla</summary>
        <div className="table-wrap"><table className="table"><thead><tr><th>Serie</th><th>Fecha</th><th className="num">Valor</th></tr></thead>
          <tbody>{series.flatMap((s) => s.pts.map((p, i) => <tr key={s.name + i}><td>{s.name}</td><td>{fmtDate(p[0])}</td><td className="num">{yFmt(p[1])}{ySuffix}</td></tr>))}</tbody></table></div>
      </details>
    </figure>
  );
}
