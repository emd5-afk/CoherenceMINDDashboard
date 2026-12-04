import {useEffect, useState} from "react";
import OverviewSummary from "@/components/BaseLine/OverciewSummary";
import {Button} from "@/components/ui";
import type { Encounter, TranscriptEntry } from "@/types/dataTypes";
import type { OverviewSpec } from "@/types/insightSpec";

interface CoherenceScoresTabProps {
  showOverviewCardData?: boolean;
  overviewCardData?: OverviewSpec;
  clinicalTranscriptsFacts: Encounter[];
}

const SECONDS_PER_ENTRY = 30;

// Placeholder until the coherence score pipeline is connected.
const getPlaceholderCoherence = (entryIndex: number) => {
  const totalSeconds = entryIndex * SECONDS_PER_ENTRY;
  const pad = (n: number) => String(n).padStart(2, "0");
  const timestamp = `${pad(Math.floor(totalSeconds / 3600))}:${pad(
    Math.floor((totalSeconds % 3600) / 60)
  )}:${pad(totalSeconds % 60)}`;
  return { timestamp, score: 0 };
};

const CoherenceScoresTab: React.FC<CoherenceScoresTabProps> = ({
  showOverviewCardData = true,
  overviewCardData,
  clinicalTranscriptsFacts,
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
        </p>

        <div className="prose prose-sm max-w-none text-[#2c2c2c]">
          <div className="flex gap-4 mb-2 text-sm font-semibold">
            <div className="w-[160px] shrink-0">Coherence Score</div>
            <div className="flex-1">Transcription</div>
          </div>
          {selectedFact?.transcript?.map((recordInfo, i) => {
            const { timestamp, score } = getPlaceholderCoherence(i);
            return (
              <div key={i} className="flex gap-4 mb-4">
                <div className="w-[160px] shrink-0 text-sm">
                  <div className="text-muted-foreground">{timestamp}</div>
                  <div>
                    <strong>Score:</strong> {score}
                  </div>
                </div>
                <div className="flex-1 space-y-1">
                  {Object.keys(recordInfo).map((key) => {
                    const value = recordInfo[key as keyof TranscriptEntry];
                    return (
                      <div key={key} className="flex">
                        <strong className="capitalize mr-2">{key}:</strong>
                        <span className="whitespace-pre-wrap">{value}</span>
                      </div>
                    );
                  })}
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
