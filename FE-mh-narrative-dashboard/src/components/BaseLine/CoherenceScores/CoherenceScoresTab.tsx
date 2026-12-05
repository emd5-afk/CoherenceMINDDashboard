import { useEffect, useMemo, useState } from "react";
import OverviewSummary from "@/components/BaseLine/OverciewSummary";
import { Button } from "@/components/ui";
import type { Encounter } from "@/types/dataTypes";
import type { OverviewSpec } from "@/types/insightSpec";
import {
  SHORT_FRAGMENT_WORDS,
  coherenceTints,
  flattenSentences,
  getEncounterCoherence,
  makeCoherenceTint,
  meanScore,
  summarizeCoherence,
  withRunningStats,
  wordCount,
} from "@/utils/coherence";
import CoherenceChart from "./CoherenceChart";

interface CoherenceScoresTabProps {
  showOverviewCardData?: boolean;
  overviewCardData?: OverviewSpec;
  clinicalTranscriptsFacts: Encounter[];
  patientName: string;
}

const StatCard: React.FC<{ label: string; value: string; note: string }> = ({ label, value, note }) => (
  <div className="flex flex-col gap-1 rounded-[10px] border border-[#e5e5e5] bg-white px-3.5 py-3">
    <span className="text-xs text-[#5c5c5c]">{label}</span>
    <span className="text-[22px] font-semibold tabular-nums">{value}</span>
    <span className="text-xs text-[#5c5c5c]">{note}</span>
  </div>
);

const LegendDot: React.FC<{ open?: boolean }> = ({ open }) => (
  <svg width="14" height="14" aria-hidden="true">
    <circle cx="7" cy="7" r="4" fill={open ? "#ffffff" : "#1f4e9c"} stroke="#1f4e9c" strokeWidth="1.4" />
  </svg>
);

const LegendLine: React.FC<{ dash: string; color: string }> = ({ dash, color }) => (
  <svg width="26" height="10" aria-hidden="true">
    <line x1="0" x2="26" y1="5" y2="5" stroke={color} strokeWidth="1.4" strokeDasharray={dash} />
  </svg>
);

const prettyLabel = (label: string) => label.replace(/_/g, " ");

const CoherenceScoresTab: React.FC<CoherenceScoresTabProps> = ({
  showOverviewCardData = true,
  overviewCardData,
  clinicalTranscriptsFacts,
  patientName,
}) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showScores, setShowScores] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);

  const dates = clinicalTranscriptsFacts?.map((fact) => fact.encounter_date);

  useEffect(() => {
    setSelectedDate(null);
  }, [patientName]);

  useEffect(() => {
    if (dates && dates.length > 0 && (!selectedDate || !dates.includes(selectedDate))) {
      setSelectedDate(dates[dates.length - 1]);
    }
  }, [dates, selectedDate]);

  const selectedFact = clinicalTranscriptsFacts?.find((fact) => fact.encounter_date === selectedDate);

  const coherence = getEncounterCoherence(patientName, selectedFact);
  const summary = coherence ? summarizeCoherence(coherence.turns) : null;
  const scoredTurns = coherence ? withRunningStats(coherence.turns) : null;
  const flat = useMemo(() => (coherence ? flattenSentences(coherence.turns) : []), [coherence]);
  const tint = coherence ? makeCoherenceTint(coherence.tintThresholds) : () => "transparent";

  // default selection: the session's lowest point
  useEffect(() => {
    setSelectedPoint(summary?.lowest?.index ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientName, selectedDate]);

  const point = flat.find((s) => s.index === selectedPoint);
  const previous = point ? flat.find((s) => s.index === point.index - 1) : undefined;
  const pointTurn = point && coherence ? coherence.turns[point.turn - 1] : undefined;

  const sessionMean = coherence?.sessionMean ?? summary?.mean ?? null;
  const baseline = coherence?.shuffled_baseline_mean ?? null;
  const rating = coherence?.tardis
    ? { label: "TARDIS", ...coherence.tardis }
    : coherence?.intendedTald
      ? { label: "Intended TALD derailment", ...coherence.intendedTald }
      : null;

  const goToTurn = (turn: number) =>
    document.getElementById(`coherence-turn-${turn}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <div className="flex gap-4 h-full py-2 px-4">
      <div className="w-[240px] shrink-0 h-full sticky top-0 z-10">
        {showOverviewCardData && overviewCardData && <OverviewSummary overviewCardData={overviewCardData} />}

        <div className={`flex flex-col gap-2 shrink-0 sticky top-0 z-10 ${showOverviewCardData ? "mt-8" : ""}`}>
          {dates?.map((date) => {
            const isSelected = selectedDate === date;
            return (
              <Button
                key={date}
                variant="outline"
                onClick={() => setSelectedDate(date)}
                className={`px-4 py-2 text-sm border-[#d9d9d9] text-left bg-white ${
                  isSelected ? "border-2 border-[#1e1e1e]" : ""
                }`}
              >
                {date}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto h-full p-5 bg-gray-50 border rounded-xl shadow flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Coherence Scores</h2>
          <p className="text-[13px] text-muted-foreground">
            {selectedDate ? `Date: ${selectedDate}` : "No date selected"}
            {coherence && ` · ${coherence.label} · ${coherence.method.package}`}
          </p>
        </div>

        {coherence?.synthetic && (
          <p className="rounded-lg border border-[#e1d3c6] bg-[#fdf6ef] px-4 py-2 text-xs text-[#5a3a1c]">
            <strong>Synthetic patient.</strong> All speech, notes and medications are invented for pipeline
            testing; severity labels are the author&apos;s intent, not clinician ratings.
          </p>
        )}

        {coherence && summary ? (
          <>
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
              <StatCard
                label="Session mean"
                value={sessionMean === null ? "—" : sessionMean.toFixed(3)}
                note={`${summary.count} of ${summary.total} sentences scored`}
              />
              <StatCard
                label="Lowest point"
                value={summary.lowest ? summary.lowest.score.toFixed(3) : "—"}
                note={summary.lowest ? `Sentence ${summary.lowest.index}, turn ${summary.lowest.turn}` : ""}
              />
              {coherence.staticMean !== null && (
                <StatCard
                  label="Static centroid mean"
                  value={coherence.staticMean.toFixed(3)}
                  note="Each sentence vs the session centroid"
                />
              )}
              {sessionMean !== null && baseline !== null && (
                <StatCard
                  label="vs shuffled order"
                  value={`${sessionMean - baseline >= 0 ? "+" : "−"}${Math.abs(sessionMean - baseline).toFixed(3)}`}
                  note={
                    coherence.shuffles
                      ? `Real order beat ${coherence.shuffles.beaten} of ${coherence.shuffles.n} shuffles`
                      : `Shuffled-order baseline ${baseline.toFixed(3)}`
                  }
                />
              )}
              {rating && (
                <StatCard label={rating.label} value={rating.score.toFixed(2)} note={`${rating.scale}. ${rating.caveat}`} />
              )}
            </div>

            <section
              aria-label="Coherence chart"
              className="flex flex-col gap-2.5 rounded-[10px] border border-[#e5e5e5] bg-white px-4 py-3.5"
            >
              <h3 className="text-[15px] font-semibold">
                {sessionMean !== null && `Session mean ${sessionMean.toFixed(3)}`}
                {summary.lowest &&
                  `; lowest ${summary.lowest.score.toFixed(3)} at sentence ${summary.lowest.index} (turn ${summary.lowest.turn})`}
              </h3>
              <div className="flex flex-wrap items-center gap-[18px] text-xs text-[#3d3d3d]">
                <span className="inline-flex items-center gap-1.5">
                  <LegendDot />
                  Sentence of {SHORT_FRAGMENT_WORDS}+ words
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LegendDot open />
                  Short fragment (&lt;{SHORT_FRAGMENT_WORDS} words): read with care
                </span>
                {sessionMean !== null && (
                  <span className="inline-flex items-center gap-1.5">
                    <LegendLine dash="6 4" color="#3d3d3d" />
                    Session mean {sessionMean.toFixed(3)}
                  </span>
                )}
                {baseline !== null && (
                  <span className="inline-flex items-center gap-1.5">
                    <LegendLine dash="2 3" color="#8a8f98" />
                    Shuffled-order baseline {baseline.toFixed(3)}
                  </span>
                )}
                <span className="text-muted-foreground">Click a point to inspect it</span>
              </div>
              <CoherenceChart
                sentences={flat}
                sessionMean={sessionMean}
                baseline={baseline}
                scoreAxis={coherence.scoreAxis}
                selected={selectedPoint}
                lowestIndex={summary.lowest?.index ?? null}
                onSelect={setSelectedPoint}
              />
            </section>

            {point && point.score !== null && (
              <div className="flex flex-col gap-1.5 rounded-[10px] border border-[#e5e5e5] bg-white px-4 py-3.5">
                <span className="text-xs text-[#5c5c5c]">
                  Selected point · sentence {point.index} · turn {point.turn} ·{" "}
                  <strong className="text-[#8a4a12]">{point.score.toFixed(3)}</strong> vs {coherence.comparedWith}
                  {point.static != null && <> · static {point.static.toFixed(3)}</>}
                </span>
                {previous && <p className="text-sm text-[#5c5c5c]">{previous.text}</p>}
                <p
                  className="self-start rounded px-1.5 py-0.5 text-[15px]"
                  style={{ backgroundColor: tint(point.score) }}
                >
                  {point.text}
                </p>
                <span className="text-xs text-[#5c5c5c]">
                  {point.first ? `First sentence of turn ${point.turn}` : `Sentence in turn ${point.turn}`}
                  {wordCount(point) < SHORT_FRAGMENT_WORDS && `, a short fragment of ${wordCount(point)} word${wordCount(point) === 1 ? "" : "s"}`}
                  .
                  {pointTurn && pointTurn.labels.length > 0 && (
                    <> Author labels for this turn: {pointTurn.labels.map(prettyLabel).join(", ")}.</>
                  )}{" "}
                  <button type="button" className="underline underline-offset-2" onClick={() => goToTurn(point.turn)}>
                    Show in transcript
                  </button>
                </span>
              </div>
            )}

            <div className="rounded-lg border bg-white px-4 py-3 text-xs text-[#3d3d3d]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <strong>Tint</strong>
                {coherenceTints(coherence.tintThresholds).map((t) => (
                  <span key={t.label} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="inline-block h-3.5 w-5 rounded-[3px] border border-[#e1d3c6]"
                      style={{ backgroundColor: t.color }}
                    />
                    {t.label}
                  </span>
                ))}
                <label className="ml-auto inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={showScores} onChange={(e) => setShowScores(e.target.checked)} />
                  Show scores
                </label>
              </div>
              <p className="mt-2 text-muted-foreground">
                Darker = lower coherence · hover a sentence for its score, running mean and running min.{" "}
                {coherence.description} Scores use {coherence.method.embedding}.
              </p>
            </div>
          </>
        ) : (
          selectedFact && (
            <p className="rounded-lg border bg-white px-4 py-3 text-sm text-muted-foreground">
              Coherence scores have not been computed for this session yet.
            </p>
          )
        )}

        <div className="max-w-none text-sm text-[#2c2c2c]">
          {selectedFact?.transcript?.map((recordInfo, i) => {
            const sentences = scoredTurns?.[i];
            const labels = coherence?.turns[i]?.labels ?? [];
            const turnMean = sentences ? meanScore(sentences) : null;
            let index = scoredTurns ? scoredTurns.slice(0, i).reduce((n, t) => n + t.length, 0) : 0;
            return (
              <div key={i} id={`coherence-turn-${i + 1}`} className="flex gap-4 border-b border-[#eceef1] py-3">
                <div className="w-[130px] shrink-0">
                  <div className="text-muted-foreground">Turn {i + 1}</div>
                  {sentences && (
                    <>
                      <div>
                        <strong>{turnMean === null ? "—" : turnMean.toFixed(2)}</strong>{" "}
                        <span className="text-muted-foreground">mean</span>
                      </div>
                      <div className="text-muted-foreground">
                        {sentences.length} sentence{sentences.length === 1 ? "" : "s"}
                      </div>
                    </>
                  )}
                  {labels.length > 0 && (
                    <div className="mt-1 text-[11px] leading-4 text-[#5c5c5c]">{labels.map(prettyLabel).join(", ")}</div>
                  )}
                </div>
                <div className="flex-1 space-y-1.5 leading-7">
                  <div className="text-muted-foreground">
                    <strong className="mr-2 text-[#3d3d3d]">Clinician:</strong>
                    <span className="whitespace-pre-wrap">{recordInfo.clinician}</span>
                  </div>
                  <div>
                    <strong className="mr-2">Patient:</strong>
                    {sentences ? (
                      sentences.map((sentence, j) => {
                        index += 1;
                        const isSel = index === selectedPoint;
                        const sentenceIndex = index;
                        return (
                          <span key={j}>
                            <span
                              title={
                                sentence.score === null
                                  ? "Not scored (first sentence of the session, or only stop words)"
                                  : `${sentence.score.toFixed(3)} vs ${coherence?.comparedWith} · running mean ${sentence.runningMean?.toFixed(3)} · running min ${sentence.runningMin?.toFixed(3)}`
                              }
                              onClick={() => sentence.score !== null && setSelectedPoint(sentenceIndex)}
                              className={`rounded-[3px] px-[3px] py-px [box-decoration-break:clone] ${
                                isSel ? "outline outline-2 outline-[#8a4a12]" : ""
                              }`}
                              style={{ backgroundColor: tint(sentence.score) }}
                            >
                              {sentence.text}
                              {showScores && sentence.score !== null && (
                                <span className="ml-1 text-[11px] tabular-nums text-[#5c5c5c]">
                                  {sentence.score.toFixed(2)}
                                </span>
                              )}
                            </span>{" "}
                          </span>
                        );
                      })
                    ) : (
                      <span className="whitespace-pre-wrap">{recordInfo.patient}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CoherenceScoresTab;
