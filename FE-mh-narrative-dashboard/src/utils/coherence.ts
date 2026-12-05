import { scaleThreshold } from "d3";
import Gabriella_Lin_Coherence from "@/data/coherence/INS-W_963.json";
import type { Encounter } from "@/types/dataTypes";

/** One patient sentence and its coherence with the patient sentence before it. */
export type CoherenceSentence = {
  text: string;
  /** Cosine similarity with the previous patient sentence; null for the session's first sentence. */
  score: number | null;
};

export type EncounterCoherence = {
  measure: string;
  description: string;
  method: {
    package: string;
    embedding: string;
    sentence_split: string;
    computed_on: string;
  };
  tardis: { score: number; scale: string; caveat: string };
  shuffled_baseline_mean: number;
  /** One entry per transcript exchange, in transcript order: that patient turn split into sentences. */
  turns: CoherenceSentence[][];
};

type PatientCoherence = {
  patient_id: string;
  patient_name: string;
  encounters: Record<string, EncounterCoherence>;
};

// Add a patient here once their sessions have been scored.
const coherenceByPatient: Record<string, PatientCoherence> = {
  "Gabriella Lin": Gabriella_Lin_Coherence as PatientCoherence,
};

const normalize = (text: string) => text.split(/\s+/).filter(Boolean).join(" ");

/**
 * Scores for one encounter, or null when that session has not been scored.
 * Also returns null if the scored sentences no longer rebuild the transcript text,
 * so that edited transcripts are never shown with stale scores.
 */
export const getEncounterCoherence = (
  patientName: string | undefined,
  encounter: Encounter | undefined
): EncounterCoherence | null => {
  if (!patientName || !encounter) return null;
  const scored = coherenceByPatient[patientName]?.encounters[encounter.encounter_date];
  if (!scored || scored.turns.length !== encounter.transcript.length) return null;
  const matchesTranscript = scored.turns.every(
    (sentences, i) =>
      normalize(sentences.map((s) => s.text).join(" ")) ===
      normalize(encounter.transcript[i].patient)
  );
  return matchesTranscript ? scored : null;
};

/** Tint steps for sequential coherence: darker = lower coherence. Single hue, so it does not rely on red/green. */
export const COHERENCE_TINTS = [
  { label: "below 0.45", color: "#f4b183" },
  { label: "0.45–0.55", color: "#f8cba8" },
  { label: "0.55–0.65", color: "#fbe2cd" },
  { label: "0.65–0.75", color: "#fdf1e6" },
  { label: "0.75 and above", color: "transparent" },
];

const tintScale = scaleThreshold<number, string>()
  .domain([0.45, 0.55, 0.65, 0.75])
  .range(COHERENCE_TINTS.map((t) => t.color));

export const coherenceTint = (score: number | null) =>
  score === null ? "transparent" : tintScale(score);

export const meanScore = (sentences: CoherenceSentence[]): number | null => {
  const scores = sentences.flatMap((s) => (s.score === null ? [] : [s.score]));
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
};

export const summarizeCoherence = (turns: CoherenceSentence[][]) => {
  const scored = turns.flatMap((sentences, turnIndex) =>
    sentences.flatMap((s) => (s.score === null ? [] : [{ ...s, score: s.score, turn: turnIndex + 1 }]))
  );
  const lowest = scored.reduce<(typeof scored)[number] | null>(
    (low, s) => (low === null || s.score < low.score ? s : low),
    null
  );
  return { mean: meanScore(turns.flat()), lowest, count: scored.length };
};

/** Each sentence with the session's running mean and running minimum up to and including it. */
export const withRunningStats = (turns: CoherenceSentence[][]) => {
  let sum = 0;
  let count = 0;
  let min: number | null = null;
  return turns.map((sentences) =>
    sentences.map((sentence) => {
      if (sentence.score !== null) {
        sum += sentence.score;
        count += 1;
        min = min === null ? sentence.score : Math.min(min, sentence.score);
      }
      return {
        ...sentence,
        runningMean: count ? sum / count : null,
        runningMin: min,
      };
    })
  );
};
