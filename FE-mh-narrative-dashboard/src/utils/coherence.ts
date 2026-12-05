import { scaleThreshold } from "d3";
import Gabriella_Lin_Coherence from "@/data/coherence/INS-W_963.json";
import { syntheticPatients } from "@/data/synthetic";
import type { Encounter } from "@/types/dataTypes";

/** One patient sentence and its coherence score. */
export type CoherenceSentence = {
  text: string;
  /** Score that drives the chart and tint; null where the sentence is not scored (e.g. the session's first). */
  score: number | null;
  /** Static-centroid cosine (synthetic patients only). */
  static?: number | null;
  /** Word count of the scored unit; under 5 = short fragment. */
  words?: number;
};

/** One transcript exchange: the patient turn split into sentences, plus any author labels. */
export type CoherenceTurn = {
  sentences: CoherenceSentence[];
  labels: string[];
};

type RawTurn = CoherenceSentence[] | { sentences: CoherenceSentence[]; labels?: string[] };

export type EncounterCoherence = {
  measure: string;
  description: string;
  /** Short name of the measure, shown under the tab title. */
  label: string;
  /** Y-axis title of the chart. */
  scoreAxis: string;
  /** What each sentence is compared with, for tooltips. */
  comparedWith: string;
  method: {
    package: string;
    embedding: string;
    sentence_split: string;
    computed_on: string;
  };
  sessionMean: number | null;
  staticMean: number | null;
  tardis: { score: number; scale: string; caveat: string } | null;
  intendedTald: { score: number; scale: string; caveat: string } | null;
  shuffled_baseline_mean: number | null;
  shuffles: { n: number; beaten: number } | null;
  tintThresholds: number[];
  synthetic: boolean;
  turns: CoherenceTurn[];
};

type RawEncounterCoherence = {
  measure: string;
  description: string;
  label?: string;
  score_axis?: string;
  compared_with?: string;
  method: EncounterCoherence["method"];
  session_mean?: number;
  static_mean?: number;
  tardis?: EncounterCoherence["tardis"];
  intended_tald?: EncounterCoherence["intendedTald"];
  shuffled_baseline_mean?: number;
  shuffles?: EncounterCoherence["shuffles"];
  tint_thresholds?: number[];
  turns: RawTurn[];
};

type PatientCoherence = {
  patient_id: string;
  patient_name: string;
  synthetic?: boolean;
  encounters: Record<string, RawEncounterCoherence>;
};

// Add a patient here once their sessions have been scored.
// Synthetic patients are registered by BE-mh-narrative-dashboard/synthetic/build_synthetic_patients.py.
const coherenceByPatient: Record<string, PatientCoherence> = {
  "Gabriella Lin": Gabriella_Lin_Coherence as PatientCoherence,
  ...Object.fromEntries(
    syntheticPatients.map((p) => [p.name, p.coherence as unknown as PatientCoherence])
  ),
};

/** Tint bands used by sequential fastText scores (the original MIND patient). */
const SEQUENTIAL_THRESHOLDS = [0.45, 0.55, 0.65, 0.75];
const TINT_COLORS = ["#f4b183", "#f8cba8", "#fbe2cd", "#fdf1e6", "transparent"];

const normalize = (text: string) => text.split(/\s+/).filter(Boolean).join(" ");

const toTurn = (t: RawTurn): CoherenceTurn =>
  Array.isArray(t) ? { sentences: t, labels: [] } : { sentences: t.sentences, labels: t.labels ?? [] };

const fromRaw = (raw: RawEncounterCoherence, synthetic: boolean): EncounterCoherence => {
  const turns = raw.turns.map(toTurn);
  return {
    measure: raw.measure,
    description: raw.description,
    label: raw.label ?? "sequential coherence (each sentence vs the one before)",
    scoreAxis: raw.score_axis ?? "Cosine vs previous sentence",
    comparedWith: raw.compared_with ?? "the previous patient sentence",
    method: raw.method,
    sessionMean: raw.session_mean ?? meanScore(turns.flatMap((t) => t.sentences)),
    staticMean: raw.static_mean ?? null,
    tardis: raw.tardis ?? null,
    intendedTald: raw.intended_tald ?? null,
    shuffled_baseline_mean: raw.shuffled_baseline_mean ?? null,
    shuffles: raw.shuffles ?? null,
    tintThresholds: raw.tint_thresholds ?? SEQUENTIAL_THRESHOLDS,
    synthetic,
    turns,
  };
};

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
  const patient = coherenceByPatient[patientName];
  const raw = patient?.encounters[encounter.encounter_date];
  if (!raw || raw.turns.length !== encounter.transcript.length) return null;
  const scored = fromRaw(raw, !!patient.synthetic);
  const matchesTranscript = scored.turns.every(
    (turn, i) =>
      normalize(turn.sentences.map((s) => s.text).join(" ")) ===
      normalize(encounter.transcript[i].patient)
  );
  return matchesTranscript ? scored : null;
};

const fmt = (x: number) => x.toFixed(2);

/** Tint steps: darker = lower coherence. Single hue, so it does not rely on red/green. */
export const coherenceTints = (thresholds: number[]) =>
  TINT_COLORS.map((color, i) => ({
    color,
    label:
      i === 0
        ? `below ${fmt(thresholds[0])}`
        : i === thresholds.length
          ? `${fmt(thresholds[i - 1])} and above`
          : `${fmt(thresholds[i - 1])}–${fmt(thresholds[i])}`,
  }));

export const makeCoherenceTint = (thresholds: number[]) => {
  const scale = scaleThreshold<number, string>().domain(thresholds).range(TINT_COLORS);
  return (score: number | null) => (score === null ? "transparent" : scale(score));
};

export const meanScore = (sentences: CoherenceSentence[]): number | null => {
  const scores = sentences.flatMap((s) => (s.score === null ? [] : [s.score]));
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
};

/** Every sentence of the session in order, numbered from 1, with its turn (1-based). */
export type FlatSentence = CoherenceSentence & { index: number; turn: number; first: boolean };

export const flattenSentences = (turns: CoherenceTurn[]): FlatSentence[] => {
  let index = 0;
  return turns.flatMap((t, ti) =>
    t.sentences.map((s, j) => ({ ...s, index: ++index, turn: ti + 1, first: j === 0 }))
  );
};

export const summarizeCoherence = (turns: CoherenceTurn[]) => {
  const flat = flattenSentences(turns);
  const scored = flat.filter((s): s is FlatSentence & { score: number } => s.score !== null);
  const lowest = scored.reduce<(typeof scored)[number] | null>(
    (low, s) => (low === null || s.score < low.score ? s : low),
    null
  );
  return { mean: meanScore(flat), lowest, count: scored.length, total: flat.length };
};

/** Each sentence with the session's running mean and running minimum up to and including it. */
export const withRunningStats = (turns: CoherenceTurn[]) => {
  let sum = 0;
  let count = 0;
  let min: number | null = null;
  return turns.map((turn) =>
    turn.sentences.map((sentence) => {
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

export const SHORT_FRAGMENT_WORDS = 5;

export const wordCount = (s: CoherenceSentence) =>
  s.words ?? (s.text.match(/[A-Za-z0-9'’]+/g) ?? []).length;
