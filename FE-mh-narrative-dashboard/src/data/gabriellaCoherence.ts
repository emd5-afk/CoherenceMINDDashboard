type SentenceScore = [end: string, seq: number | null, runningMean: number | null, runningMin: number | null];

// Each ending marks a scored sentence within the corresponding patient transcript turn.
export const gabriellaCoherence: SentenceScore[][] = [
  [["Hi.", null, null, null], ["I guess.", 0.678, 0.678, 0.678], ["bit numb.", 0.672, 0.676, 0.672]],
  [["a difference.", 0.679, 0.677, 0.672], ["sad, anything.", 0.787, 0.704, 0.672], ["the motions.", 0.702, 0.704, 0.672]],
  [["all day.", 0.607, 0.688, 0.607], ["the most.", 0.606, 0.676, 0.606]],
  [["over and over.", 0.874, 0.701, 0.606]],
  [["at everything.", 0.856, 0.718, 0.606], ["I think.", 0.856, 0.732, 0.606]],
  [["honestly.", 0.773, 0.736, 0.606], ["same stuff.", 0.740, 0.736, 0.606]],
  [["I tried.", 0.524, 0.720, 0.524], ["messed up.", 0.527, 0.706, 0.524], ["isn’t true.", 0.872, 0.717, 0.524]],
  [["Umm.", 0.609, 0.710, 0.524], ["one night.", 0.557, 0.701, 0.524], ["seemed happy.", 0.641, 0.698, 0.524]],
  [["thank you.", 0.792, 0.703, 0.524], ["that’s nothing.", 0.764, 0.706, 0.524]],
  [["I guess so.", 0.619, 0.702, 0.524], ["you mean.", 0.648, 0.699, 0.524]],
  [["a little.", 0.760, 0.702, 0.524], ["was walking.", 0.541, 0.695, 0.524], ["for a bit.", 0.550, 0.689, 0.524]],
  [["the block.", 0.554, 0.684, 0.524], ["were short.", 0.607, 0.681, 0.524]],
  [["very long.", 0.802, 0.686, 0.524], ["still tired.", 0.709, 0.686, 0.524]],
  [["my mom.", 0.538, 0.682, 0.524], ["the university.", 0.491, 0.675, 0.491], ["got frustrated.", 0.575, 0.672, 0.491], ["my room.", 0.612, 0.670, 0.491]],
  [["a disappointment.", 0.573, 0.668, 0.491], ["down again.", 0.673, 0.668, 0.491]],
  [["It’s hard.", 0.733, 0.670, 0.491], ["about me.", 0.550, 0.666, 0.491], ["for her.", 0.606, 0.665, 0.491]],
  [["see me happy.", 0.712, 0.666, 0.491], ["the time.", 0.697, 0.667, 0.491], ["I just…", 0.521, 0.663, 0.491], ["bad I feel.", 0.567, 0.661, 0.491]],
  [["could try.", 0.652, 0.661, 0.491], ["say though.", 0.612, 0.660, 0.491], ["hard time’?", 0.782, 0.662, 0.491]],
  [["I could try.", 0.389, 0.656, 0.389], ["it feels.", 0.604, 0.655, 0.389]],
  [["this week.", 0.529, 0.653, 0.389], ["It was okay.", 0.548, 0.650, 0.389], ["seemed mad.", 0.570, 0.649, 0.389], ["through it.", 0.686, 0.650, 0.389]],
  [["went on.", 0.736, 0.651, 0.389], ["a second.", 0.715, 0.652, 0.389]],
  [["with me.", 0.758, 0.654, 0.389]],
  [["like that.", 0.630, 0.654, 0.389], ["to try.", 0.782, 0.656, 0.389]],
  [["try that.", 0.875, 0.660, 0.389], ["if I do.", 0.807, 0.663, 0.389]],
  [["a lot.", 0.702, 0.663, 0.389], ["no reason.", 0.788, 0.665, 0.389]],
  [["to sleep.", 0.668, 0.665, 0.389], ["not always.", 0.824, 0.668, 0.389]],
  [["It’s okay.", 0.709, 0.669, 0.389], ["can’t sleep.", 0.645, 0.668, 0.389]],
  [["Not really.", 0.617, 0.667, 0.389], ["it’s fine.", 0.660, 0.667, 0.389], ["with breakfast.", 0.595, 0.666, 0.389]],
  [["this way.", 0.656, 0.666, 0.389], ["went away.", 0.685, 0.666, 0.389]],
  [["really behind.", 0.756, 0.668, 0.389], ["I’m stuck.", 0.707, 0.668, 0.389], ["at all.", 0.801, 0.670, 0.389]],
  [["left it.", 0.781, 0.672, 0.389]],
  [["embarrassed.", 0.812, 0.673, 0.389], ["been around.", 0.766, 0.675, 0.389]],
  [["maybe possible.", 0.654, 0.674, 0.389], ["overthinking it.", 0.738, 0.675, 0.389]],
  [["Maybe…", 0.511, 0.673, 0.389], ["I can try.", 0.457, 0.670, 0.389], ["I’ll try.", 0.800, 0.672, 0.389]],
  [["feels okay.", 0.723, 0.673, 0.389], ["I’ll try.", 0.598, 0.672, 0.389]],
  [["that’s it.", 0.886, 0.674, 0.389], ["for listening.", 0.577, 0.673, 0.389]],
  [["Thank you.", 0.730, 0.674, 0.389], ["next week.", 0.585, 0.673, 0.389]],
];

export function alignCoherenceScores(patientText: string, scores: SentenceScore[]) {
  let start = 0;
  const sentences: { text: string; seq: number | null; runningMean: number | null; runningMin: number | null }[] = [];
  for (const [end, seq, runningMean, runningMin] of scores) {
    const endIndex = patientText.indexOf(end, start);
    if (endIndex === -1) return null;
    const next = endIndex + end.length;
    sentences.push({ text: patientText.slice(start, next).trim(), seq, runningMean, runningMin });
    start = next;
  }
  return patientText.slice(start).trim() ? null : sentences;
}
