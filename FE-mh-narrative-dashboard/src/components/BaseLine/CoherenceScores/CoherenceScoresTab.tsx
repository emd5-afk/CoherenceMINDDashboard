import {useEffect, useState} from "react";
import OverviewSummary from "@/components/BaseLine/OverciewSummary";
import {Button} from "@/components/ui";
import type { Encounter } from "@/types/dataTypes";
import type { OverviewSpec } from "@/types/insightSpec";
import {
  COHERENCE_TINTS,
  coherenceTint,
  getEncounterCoherence,
  meanScore,
  summarizeCoherence,
  withRunningStats,
} from "@/utils/coherence";

interface CoherenceScoresTabProps {
  showOverviewCardData?: boolean;
  overviewCardData?: OverviewSpec;
  clinicalTranscriptsFacts: Encounter[];
  patientName: string;
}

const CoherenceScoresTab: React.FC<CoherenceScoresTabProps> = ({
  showOverviewCardData = true,
  overviewCardData,
  clinicalTranscriptsFacts,
  patientName,
}) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showScores, setShowScores] = useState(false);

  const dates = clinicalTranscriptsFacts?.map((fact) => fact.encounter_date);

  useEffect(() => {
    if (dates && dates.length > 0 && !selectedDate) {
      setSelectedDate(dates[dates.length - 1]);
    }
  }, [dates, selectedDate]);

  const selectedFact = clinicalTranscriptsFacts?.find(
    (fact) => fact.encounter_date === selectedDate
  );

  const coherence = getEncounterCoherence(patientName, selectedFact);
  const summary = coherence ? summarizeCoherence(coherence.turns) : null;
  const scoredTurns = coherence ? withRunningStats(coherence.turns) : null;

  return (
    <div className="flex gap-4 h-full py-2 px-4">
      <div className="w-[240px] shrink-0 h-full sticky top-0 z-10">
        {showOverviewCardData && overviewCardData && (
          <OverviewSummary overviewCardData={overviewCardData} />
        )}

        <div
          className={`flex flex-col gap-2 shrink-0 sticky top-0 z-10 ${
            showOverviewCardData ? "mt-8" : ""
          }`}
        >
          {dates?.map((date) => {
            const isSelected = selectedDate === date;
            const baseClasses = "px-4 py-2 text-sm border-[#d9d9d9] text-left";
            const selectedBorder = "border-2 border-[#1e1e1e]";

            return (
              <Button
                key={date}
                variant="outline"
                onClick={() => setSelectedDate(date)}
                className={`${baseClasses} bg-white ${
                  isSelected ? selectedBorder : ""
                }`}
              >
                {date}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto h-full p-4 bg-gray-50 border rounded-xl shadow">
        <h2 className="text-lg font-semibold">Coherence Scores</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {selectedDate ? `Date: ${selectedDate}` : "No date selected"}
          {coherence &&
            " · each patient sentence is tinted by its coherence with the patient sentence before it · hover a sentence for its score, running mean and running min"}
        </p>

        {coherence && summary ? (
          <div className="mb-4 rounded-lg border bg-white px-4 py-3 text-xs text-[#3d3d3d]">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <strong>Sequential coherence</strong>
              {COHERENCE_TINTS.map((tint) => (
                <span key={tint.label} className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3.5 w-5 rounded-[3px] border border-[#e1d3c6]"
                    style={{ backgroundColor: tint.color }}
                  />
                  {tint.label}
                </span>
              ))}
              <label className="ml-auto inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showScores}
                  onChange={(e) => setShowScores(e.target.checked)}
                />
                Show scores
              </label>
            </div>
            <p className="mt-2 text-muted-foreground">
              Darker = lower coherence · Session mean{" "}
              <strong className="text-[#1e1e1e]">{summary.mean?.toFixed(3)}</strong> over{" "}
              {summary.count} sentence pairs (shuffled-order baseline{" "}
              {coherence.shuffled_baseline_mean.toFixed(3)})
              {summary.lowest && (
                <>
                  {" "}· Lowest{" "}
                  <strong className="text-[#1e1e1e]">{summary.lowest.score.toFixed(3)}</strong>{" "}
                  in turn {summary.lowest.turn} (“{summary.lowest.text}”)
                </>
              )}
            </p>
            <p className="mt-1 text-muted-foreground">
              TARDIS <strong className="text-[#1e1e1e]">{coherence.tardis.score.toFixed(2)}</strong>{" "}
              ({coherence.tardis.scale}). {coherence.tardis.caveat} Scores use{" "}
              {coherence.method.embedding}; clinician speech is not scored.
            </p>
          </div>
        ) : (
          selectedFact && (
            <p className="mb-4 rounded-lg border bg-white px-4 py-3 text-sm text-muted-foreground">
              Coherence scores have not been computed for this session yet.
            </p>
          )
        )}

        <div className="max-w-none text-sm text-[#2c2c2c]">
          {selectedFact?.transcript?.map((recordInfo, i) => {
            const sentences = scoredTurns?.[i];
            const turnMean = sentences ? meanScore(sentences) : null;
            return (
              <div key={i} className="flex gap-4 border-b border-[#eceef1] py-3">
                <div className="w-[110px] shrink-0">
                  <div className="text-muted-foreground">Turn {i + 1}</div>
                  {sentences && (
                    <div>
                      <strong>{turnMean === null ? "—" : turnMean.toFixed(2)}</strong>{" "}
                      <span className="text-muted-foreground">mean</span>
                    </div>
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
                        const comparedWith =
                          j === 0
                            ? "the last sentence of the previous patient turn"
                            : "the previous sentence";
                        return (
                          <span key={j}>
                            <span
                              title={
                                sentence.score === null
                                  ? "First sentence of the session: no score"
                                  : `${sentence.score.toFixed(3)} vs ${comparedWith} · running mean ${sentence.runningMean?.toFixed(3)} · running min ${sentence.runningMin?.toFixed(3)}`
                              }
                              className="rounded-[3px] px-[3px] py-px [box-decoration-break:clone]"
                              style={{ backgroundColor: coherenceTint(sentence.score) }}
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
