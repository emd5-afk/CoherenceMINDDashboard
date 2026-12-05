import { scaleLinear } from "d3";
import type { KeyboardEvent } from "react";
import { SHORT_FRAGMENT_WORDS, wordCount, type FlatSentence } from "@/utils/coherence";

const W = 1080;
const H = 300;
const M = { top: 16, right: 20, bottom: 44, left: 52 };
const INK = "#1f4e9c";
const LOW = "#8a4a12";

interface CoherenceChartProps {
  sentences: FlatSentence[];
  sessionMean: number | null;
  baseline: number | null;
  scoreAxis: string;
  selected: number | null;
  lowestIndex: number | null;
  onSelect: (index: number) => void;
}

/** Option 1 of the Coherence Scores mockup: one point per patient sentence, alternate turns shaded. */
const CoherenceChart: React.FC<CoherenceChartProps> = ({
  sentences,
  sessionMean,
  baseline,
  scoreAxis,
  selected,
  lowestIndex,
  onSelect,
}) => {
  const n = sentences.length;
  const scores = sentences.flatMap((s) => (s.score === null ? [] : [s.score]));
  const refs = [sessionMean, baseline].filter((v): v is number => v !== null);
  const lo = Math.min(...scores, ...refs);
  const hi = Math.max(...scores, ...refs);
  const pad = Math.max(0.02, (hi - lo) * 0.08);
  const y = scaleLinear().domain([lo - pad, hi + pad]).nice(5).range([H - M.bottom, M.top]);
  const x = scaleLinear().domain([1, Math.max(n, 2)]).range([M.left, W - M.right]);
  const step = n > 1 ? x(2) - x(1) : 0;

  // shaded band for every other turn
  const bands: { turn: number; from: number; to: number }[] = [];
  sentences.forEach((s) => {
    const last = bands[bands.length - 1];
    if (last && last.turn === s.turn) last.to = s.index;
    else bands.push({ turn: s.turn, from: s.index, to: s.index });
  });

  const segments: string[] = [];
  let current: string[] = [];
  sentences.forEach((s) => {
    if (s.score === null) {
      if (current.length) segments.push(current.join(" "));
      current = [];
    } else current.push(`${x(s.index).toFixed(1)},${y(s.score).toFixed(1)}`);
  });
  if (current.length) segments.push(current.join(" "));

  const xTicks = [1, ...x.ticks(6).filter((t) => Number.isInteger(t) && t > 1 && t < n - 2), n];
  const low = sentences.find((s) => s.index === lowestIndex);

  const onKey = (e: KeyboardEvent, index: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(index);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      role="img"
      aria-label={`Line chart of coherence for ${n} patient sentences.${
        sessionMean !== null ? ` Session mean ${sessionMean.toFixed(3)}.` : ""
      }${low?.score != null ? ` Lowest ${low.score.toFixed(3)} at sentence ${low.index}.` : ""}`}
    >
      {bands
        .filter((_, i) => i % 2 === 1)
        .map((b) => (
          <rect
            key={b.turn}
            x={x(b.from) - step / 2}
            y={M.top}
            width={(b.to - b.from + 1) * step}
            height={H - M.top - M.bottom}
            fill="#eef0f3"
          />
        ))}
      {y.ticks(5).map((t) => (
        <g key={t}>
          <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="#e1e3e8" />
          <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#5c5c5c">
            {+t.toFixed(2)}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle" fontSize={11} fill="#5c5c5c">
          {t}
        </text>
      ))}
      <text x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="#3d3d3d">
        Sentence (patient speech) · shaded bands = alternate patient turns
      </text>
      <text
        x={14}
        y={(M.top + H - M.bottom) / 2}
        textAnchor="middle"
        fontSize={12}
        fill="#3d3d3d"
        transform={`rotate(-90 14 ${(M.top + H - M.bottom) / 2})`}
      >
        {scoreAxis}
      </text>
      {baseline !== null && (
        <line x1={M.left} x2={W - M.right} y1={y(baseline)} y2={y(baseline)} stroke="#8a8f98" strokeWidth={1.2} strokeDasharray="2 3" />
      )}
      {sessionMean !== null && (
        <line x1={M.left} x2={W - M.right} y1={y(sessionMean)} y2={y(sessionMean)} stroke="#3d3d3d" strokeWidth={1.2} strokeDasharray="6 4" />
      )}
      {segments.map((pts, i) => (
        <polyline key={i} points={pts} fill="none" stroke={INK} strokeWidth={1.4} />
      ))}
      {sentences.map((s) => {
        if (s.score === null) return null;
        const short = wordCount(s) < SHORT_FRAGMENT_WORDS;
        const isSel = s.index === selected;
        const label = `Sentence ${s.index} · turn ${s.turn} · ${s.score.toFixed(3)} · ${s.text}`;
        return (
          <g
            key={s.index}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={isSel}
            className="cursor-pointer outline-none focus-visible:[&>circle:last-child]:stroke-[3]"
            onClick={() => onSelect(s.index)}
            onKeyDown={(e) => onKey(e, s.index)}
          >
            <title>{label}</title>
            {/* larger invisible hit area */}
            <circle cx={x(s.index)} cy={y(s.score)} r={Math.max(6, step / 2)} fill="transparent" />
            <circle
              cx={x(s.index)}
              cy={y(s.score)}
              r={isSel ? 5.5 : 3.6}
              fill={short ? "#ffffff" : INK}
              stroke={isSel ? LOW : INK}
              strokeWidth={isSel ? 2.4 : 1.4}
            />
          </g>
        );
      })}
      {low?.score != null && (
        <text
          x={Math.min(x(low.index) + 8, W - M.right - 220)}
          y={Math.min(y(low.score) + 4, H - M.bottom - 4)}
          fontSize={12}
          fill={LOW}
          fontWeight={600}
        >
          Lowest: {low.score.toFixed(3)} · “{low.text.length > 34 ? `${low.text.slice(0, 33)}…` : low.text}”
        </text>
      )}
    </svg>
  );
};

export default CoherenceChart;
