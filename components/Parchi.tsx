import { SAMPLES } from "@/lib/samples";
import type { SampleId } from "@/lib/types";

/**
 * A drawn handwritten parchi (paper slip), used for sample documents and on the landing page.
 * highlight: index of a line to mark, as the review screen does.
 */
export function Parchi({ sample, highlight, className }: { sample: SampleId; highlight?: number; className?: string }) {
  const s = SAMPLES[sample];
  const W = 360, top = 112, gap = 40;
  const H = top + s.lines.length * gap + 70;
  const total = s.lines.reduce((a, l) => a + l.qty * l.rate, 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={`Handwritten parchi from ${s.party} with ${s.lines.length} lines`}>
      <defs>
        <linearGradient id={`pp-${sample}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdf9ee" />
          <stop offset="1" stopColor="#f3ead2" />
        </linearGradient>
      </defs>
      <path d={`M6 6 H${W - 6} V${H - 14} ${Array.from({ length: 29 }, (_, i) => `L${W - 6 - (i + 1) * 12} ${H - 14 + (i % 2 === 0 ? 8 : 0)}`).join(" ")} Z`} fill={`url(#pp-${sample})`} stroke="#e4d8b8" />
      <line x1="46" y1="16" x2="46" y2={H - 20} stroke="#e8a3a3" strokeWidth="1.2" />
      {Array.from({ length: Math.floor((H - 40) / gap) + 1 }, (_, i) => (
        <line key={i} x1="10" x2={W - 10} y1={top - 30 + i * gap + 10} y2={top - 30 + i * gap + 10} stroke="#c9d8e8" strokeWidth="0.8" />
      ))}
      <g fontFamily="var(--font-kalam), cursive" fill="#22325a">
        <text x="58" y="44" fontSize="22" fontWeight="700">{s.party}</text>
        <text x={W - 20} y="44" fontSize="16" textAnchor="end">{s.date}</text>
        {s.lines.map((l, i) => {
          const y = top + i * gap;
          const hl = highlight === i;
          return (
            <g key={i} transform={`rotate(${((i % 3) - 1) * 0.5} 180 ${y})`}>
              {hl && <rect x="50" y={y - 24} width={W - 62} height="34" rx="6" fill="#1f8f99" opacity="0.16" stroke="#1f8f99" />}
              <text x="20" y={y} fontSize="16">{i + 1}.</text>
              <text x="58" y={y} fontSize="17">{l.raw}</text>
              <text x={W - 20} y={y} fontSize="16" textAnchor="end">{l.qty} × {l.rate}</text>
            </g>
          );
        })}
        <line x1={W - 130} x2={W - 18} y1={top + s.lines.length * gap - 18} y2={top + s.lines.length * gap - 18} stroke="#22325a" strokeWidth="1.2" />
        <text x={W - 20} y={top + s.lines.length * gap + 6} fontSize="19" fontWeight="700" textAnchor="end">₹{total.toLocaleString("en-IN")}</text>
      </g>
    </svg>
  );
}
