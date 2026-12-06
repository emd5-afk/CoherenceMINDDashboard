"""Score synthetic postpartum check-in transcripts for sentence-to-sentence coherence.

Input  : JSON with patients -> sessions -> turns (clinician question, patient answer).
Output : the same structure with a score for every patient sentence, per-session
         summaries and a plain-language, observation-only reading.

Usage:
    pip install -r requirements.txt
    python -m spacy download en_core_web_md
    python code/score_checkins.py --input data/checkins_input.json \
        --output data/checkins_scored.json --csv data/session_scores.csv

ALL DATA IN THIS FOLDER IS SYNTHETIC. This is a research prototype, not a clinical tool.

Method (kept deliberately simple so every number can be traced):
  1. Only the patient's answers are scored.
  2. Each answer is split into sentences at . ? !
  3. A sentence vector is the mean of the spaCy word vectors of its content words
     (alphabetic, not a stop word), normalised to length 1.
  4. Each sentence is compared (cosine) with the sentence before it IN THE SAME ANSWER.
     The first sentence of an answer has no score.
  5. A session's average is compared with the same woman's first check-in.
     z = difference / standard error of the difference between the two sets of pair scores.
     z <= -2            -> "Possible signs of disorganized speech."
     -2 < z <= -1       -> "Slightly less connected speech."
     otherwise          -> "No signs of disorganized speech."
     These cut-offs are statistical conventions. They are NOT validated clinical thresholds.
"""
import argparse, csv, json, random, re

import numpy as np
import spacy

LOWLINE = 0.35          # pairs below this are counted as "low-scoring"
SHORT_WORDS = 5         # sentences with fewer words are flagged as unreliable
N_SHUFFLES, SHUFFLE_SEED = 300, 7


def split_sents(answer):
    return [s.strip() for s in re.split(r"(?<=[.?!])\s+", answer.strip()) if s.strip()]


def nwords(text):
    return len(re.findall(r"[A-Za-z']+", text))


def make_vec(nlp):
    stop = nlp.Defaults.stop_words

    def vec(sentence):
        toks = [t for t in nlp.make_doc(sentence) if t.is_alpha and t.lower_ not in stop and t.has_vector]
        if not toks:
            return None
        v = np.mean([t.vector for t in toks], axis=0)
        n = np.linalg.norm(v)
        return v / n if n > 0 else None

    return vec


def shuffled_mean(vecs_by_answer):
    """Average score after shuffling the order of all her sentences (answer sizes kept)."""
    rng = random.Random(SHUFFLE_SEED)
    flat = [v for vs in vecs_by_answer for v in vs]
    sizes = [len(vs) for vs in vecs_by_answer]
    out = []
    for _ in range(N_SHUFFLES):
        p = flat[:]
        rng.shuffle(p)
        k, sc = 0, []
        for sz in sizes:
            seg = p[k:k + sz]
            k += sz
            sc += [float(seg[i - 1] @ seg[i]) for i in range(1, sz) if seg[i - 1] is not None and seg[i] is not None]
        out.append(np.mean(sc))
    return float(np.mean(out))


def score_session(session, vec):
    turns_out, vecs_by_answer, pairs, answers = [], [], [], []
    for qi, turn in enumerate(session["turns"]):
        answer = turn["patient"]
        answers.append(answer)
        sents = split_sents(answer)
        vs = [vec(s) for s in sents]
        vecs_by_answer.append(vs)
        scored, xs = [], []
        for si, s in enumerate(sents):
            x = None
            if si > 0 and vs[si - 1] is not None and vs[si] is not None:
                x = float(vs[si - 1] @ vs[si])
            short = nwords(s) < SHORT_WORDS
            scored.append(dict(t=s, s=None if x is None else round(x, 3), short=short))
            if x is not None:
                xs.append(x)
                pairs.append(dict(s=x, q=qi, i=si, prev=sents[si - 1], cur=s,
                                  short=short or nwords(sents[si - 1]) < SHORT_WORDS))
        turns_out.append(dict(clin=turn["clinician"], sents=scored,
                              mean=round(float(np.mean(xs)), 3) if xs else None))
    allx = [d["s"] for d in pairs]
    full = [d for d in pairs if not d["short"]]
    low = min(pairs, key=lambda d: d["s"])
    lowfull = min(full, key=lambda d: d["s"])
    rnd = lambda d: {k: (round(v, 3) if k == "s" else v) for k, v in d.items()}
    return dict(date=session["date"], day=session["day"], mean=round(float(np.mean(allx)), 3),
                n_pairs=len(allx), n_sents=sum(len(t["sents"]) for t in turns_out),
                low=rnd(low), lowfull=rnd(lowfull), n_low=int(sum(x < LOWLINE for x in allx)),
                words=round(float(np.mean([nwords(a) for a in answers])), 1),
                shuffled=round(shuffled_mean(vecs_by_answer), 3), turns=turns_out,
                closing=session.get("closing", ""))


def pair_scores(session):
    return np.array([x["s"] for t in session["turns"] for x in t["sents"] if x["s"] is not None])


def add_readings(sessions):
    """Observation-only reading of each check-in, relative to her first check-in."""
    s0 = sessions[0]
    x0 = pair_scores(s0)
    for k, s in enumerate(sessions):
        xs = pair_scores(s)
        s["sd"] = round(float(xs.std(ddof=1)), 3)
        lf, lo = s["lowfull"], s["low"]
        ev = [dict(quote=lf["prev"] + " → " + lf["cur"],
                   note="the two full sentences that connect least (%.2f)" % lf["s"], q=lf["q"], i=lf["i"])]
        if lo["short"] and (lo["q"], lo["i"]) != (lf["q"], lf["i"]):
            ev.append(dict(quote=lo["cur"], q=lo["q"], i=lo["i"],
                           note="lowest score of the check-in (%.2f); it involves a very short sentence, so read it with care" % lo["s"]))
        if k == 0:
            s["diff"], s["z"] = None, None
            s["summary"] = dict(
                badge="STARTING POINT", level="first", lead="This check-in sets her personal baseline.",
                meaning="Later check-ins are read against how her speech connects today, because people differ in how they normally talk.",
                numbers="Average score %.2f across %d sentence pairs." % (s["mean"], s["n_pairs"]), speech=None, evidence=ev,
                compare="No earlier scored check-in to compare with. %d of %d sentence pairs scored below %.2f." % (s["n_low"], s["n_pairs"], LOWLINE))
            continue
        d = s["mean"] - s0["mean"]
        se = float(np.sqrt(xs.var(ddof=1) / len(xs) + x0.var(ddof=1) / len(x0)))
        z = d / se
        s["diff"], s["z"] = round(d, 3), round(z, 2)
        if s["z"] <= -2:
            badge, level, lead = "POSSIBLE SIGNS", "possible", "Possible signs of disorganized speech."
            meaning = "Her sentences follow from one another much less than at her first check-in. The drop is larger than the usual variation between check-ins."
        elif s["z"] <= -1:
            badge, level, lead = "SLIGHT CHANGE", "slight", "Slightly less connected speech."
            meaning = "Her sentences follow from one another a little less than at her first check-in. A drop this size is common from one check-in to the next."
        else:
            badge, level, lead = "NO SIGNS", "none", "No signs of disorganized speech."
            meaning = ("Her sentences follow from one another more closely than at her first check-in." if s["z"] >= 2
                       else "Her sentences follow from one another about as well as at her first check-in.")
        r = s["words"] / s0["words"]
        speech = None
        if r >= 1.2:
            speech = "She is talking more than at her first check-in (%.0f words per answer, up from %.0f)." % (s["words"], s0["words"])
        elif r <= 0.8:
            speech = "She is saying less than at her first check-in (%.0f words per answer, down from %.0f)." % (s["words"], s0["words"])
        s["summary"] = dict(
            badge=badge, level=level, lead=lead, meaning=meaning,
            numbers="Average score %.2f, compared with %.2f at her first check-in on %s." % (s["mean"], s0["mean"], s0["date"]),
            speech=speech, evidence=ev,
            compare="%d of %d sentence pairs scored below %.2f; at her first check-in, %d of %d." % (s["n_low"], s["n_pairs"], LOWLINE, s0["n_low"], s0["n_pairs"]))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--input", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--csv", help="optional: one row per check-in")
    ap.add_argument("--model", default="en_core_web_md", help="spaCy model name or path (needs word vectors)")
    args = ap.parse_args()

    nlp = spacy.load(args.model)
    vec = make_vec(nlp)
    data = json.load(open(args.input, encoding="utf-8"))
    rows = []
    for p in data["patients"]:
        p["sessions"] = [score_session(s, vec) for s in p["sessions"]]
        add_readings(p["sessions"])
        for s in p["sessions"]:
            rows.append(dict(patient=p["name"], group=p["group"], date=s["date"], day=s["day"], average_score=s["mean"],
                             sd=s["sd"], sentence_pairs=s["n_pairs"], change_from_first=s["diff"], z=s["z"],
                             words_per_answer=s["words"], shuffled_order_average=s["shuffled"],
                             low_pairs=s["n_low"], reading=s["summary"]["badge"]))
    data["meta"] = dict(
        model="spaCy %s %s word vectors (stand-in for the team's own calculator)" % (nlp.meta["name"], nlp.meta["version"]),
        lowline=LOWLINE, note="Synthetic patients written by Claude. Not real people. Not for clinical use.",
        rule="Reading by change from her first check-in, in standard errors of the difference (z): "
             "z <= -2 possible signs; -2 < z <= -1 slight change; otherwise no signs. "
             "Speech note when words per answer change by 20% or more.")
    json.dump(data, open(args.output, "w", encoding="utf-8"), ensure_ascii=False)
    if args.csv:
        with open(args.csv, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)
    print("scored %d check-ins for %d patients -> %s" % (len(rows), len(data["patients"]), args.output))


if __name__ == "__main__":
    main()
