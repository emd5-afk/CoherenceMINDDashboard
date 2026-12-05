import {useEffect, useState} from "react";
import OverviewSummary from "@/components/BaseLine/OverciewSummary";
import {Button} from "@/components/ui";
import { alignCoherenceScores, gabriellaCoherence } from "@/data/gabriellaCoherence";
import type { Encounter } from "@/types/dataTypes";
import type { OverviewSpec } from "@/types/insightSpec";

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

  const dates = clinicalTranscriptsFacts?.map((fact) => fact.encounter_date);

  useEffect(() => {
    if (dates && dates.length > 0 && !selectedDate) {
      setSelectedDate(dates[dates.length - 1]);
    }
  }, [dates, selectedDate]);

  const selectedFact = clinicalTranscriptsFacts?.find(
    (fact) => fact.encounter_date === selectedDate
  );
  const hasScores = patientName === "Gabriella Lin" && selectedDate === "2021-05-09" && !!selectedFact;

  return (
    <div className="flex gap-4 h-full py-2 px-4">
      <div className="w-[240px] shrink-0 h-full sticky top-0 z-10">
        {showOverviewCardData && overviewCardData && (
          <OverviewSummary overviewCardData={overviewCardData} />
        )}

        {hasScores && (
          <div className="bg-white shadow-sm rounded-xl px-3 py-2 border border-gray-200 mt-4">
            <h3 className="text-base font-semibold">TARDIS Score</h3>
            <p className="text-sm">1.7492 / 4</p>
            <p className="text-sm text-gray-600">Higher scores mean more incoherence.</p>
          </div>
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
        </p>
        {!hasScores && selectedFact && (
          <p className="text-sm text-muted-foreground mb-4">
            Coherence scores are not available for this transcript.
          </p>
        )}

        <div className="prose prose-sm max-w-none text-[#2c2c2c]">
          {selectedFact?.transcript?.map((recordInfo, i) => {
            const sentences = hasScores && gabriellaCoherence[i]
              ? alignCoherenceScores(recordInfo.patient, gabriellaCoherence[i])
              : null;
            return (
              <div key={i} className="mb-4 space-y-2 text-sm">
                <div className="flex">
                  <strong className="mr-2">Clinician:</strong>
                  <span className="whitespace-pre-wrap">{recordInfo.clinician}</span>
                </div>
                <div className="flex">
                  <strong className="mr-2">Patient:</strong>
                  {sentences ? (
                    <div className="flex-1 space-y-2">
                      {sentences.map((sentence, j) => (
                        <div key={j} className="flex gap-4">
                          <span className="flex-1">{sentence.text}</span>
                          <span className="w-[160px] shrink-0 text-gray-600">
                            {sentence.seq === null ? "Score unavailable" : (
                              <>
                                <span className="block">Score: {sentence.seq.toFixed(3)}</span>
                                <span className="block">Running mean: {sentence.runningMean?.toFixed(3)}</span>
                                <span className="block">Running min: {sentence.runningMin?.toFixed(3)}</span>
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <span className="whitespace-pre-wrap">{recordInfo.patient}</span>
                      {hasScores && <p className="text-gray-600">Scores unavailable for this turn.</p>}
                    </div>
                  )}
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
