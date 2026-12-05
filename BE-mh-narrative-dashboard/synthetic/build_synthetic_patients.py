"""Build dashboard data for the synthetic psychosis patients (SYN-P01..P03).

ALL CONTENT IS SYNTHETIC: invented patients, written to exercise the coherence pipeline.

For every SYN-P0*_annotated.txt beside this script, and its entry in personas_synthetic.json,
writes into the frontend (FE-mh-narrative-dashboard/src/data/):

  SYN-P0x.json             MIND-shaped patient record (overview, session_subjective_info with
                           transcripts, SOAP notes and medications). No surveys, passive sensing
                           or LLM insights exist for these patients, so those lists are empty.
  coherence/SYN-P0x.json   per-sentence coherence scores for the Coherence Scores tab.
  synthetic/index.ts       generated registry that the frontend imports; do not edit by hand.

Scores use the best-performing spaCy metrics of the SimCSE rerun (2026-12-05; Spearman vs
intended TALD derailment over 10 encounters: static centroid mean -0.908, cumulative centroid
mean -0.871). Segmentation, embedding and cosine are imported from coherence_simcse.py, unchanged:
  - units: untrained NLTK Punkt sentences of patient speech, also split at "..."
  - embedding: mean of spaCy en_core_web_lg vectors without stop words / punctuation
  - cumulative (drives the chart and tint): each unit vs the mean of all earlier units of the
    session; the session's first unit has no score
  - static: each unit vs the session centroid (all units)
  - units whose vector is all zeros (only stop words, e.g. "No.") have no score
The encounter means written here equal coherence_simcse.py's spacy `cumulative_mean` and
`static_mean`; the script checks this before writing anything.

Usage (Python 3.10+):
  pip install nltk spacy numpy
  python -m spacy download en_core_web_lg      # 3.8.0 was used
  python build_synthetic_patients.py           # --shuffles N --seed S to change the baseline

To add a patient: put SYN-P0x_<name>_annotated.txt here (format in README.md), add its persona
to personas_synthetic.json, rerun. Tint bands are pooled quintiles of every synthetic sentence
score, so they move when patients are added.
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from coherence_simcse import cos, make_embedder, parse, units  # noqa: E402

FE_DATA = os.path.normpath(os.path.join(HERE, "..", "..", "FE-mh-narrative-dashboard", "src", "data"))
SHORT_WORDS = 5  # fewer words than this = short fragment, marked open in the chart


# ---------------------------------------------------------------- notes and medications
def parse_notes(path):
    """Per encounter, in file order: SOAP note lines and medication rows."""
    out, cur, mode = [], None, None
    for line in open(path, encoding="utf-8"):
        line = line.rstrip("\n")
        if line.startswith("#ENCOUNTER"):
            cur = dict(note=[], meds=[]); out.append(cur); mode = None
        elif line.startswith("#NOTE"):
            mode = "note"
        elif line.startswith("#MEDS"):
            mode = "meds"
        elif line.startswith("#END"):
            mode = None
        elif cur is not None and mode == "note" and line.strip():
            cur["note"].append(line)
        elif cur is not None and mode == "meds" and line.strip():
            date, med, dose, freq = [x.strip() for x in line.split("|", 3)]
            cur["meds"].append(dict(date=date, medication=med, dosage=dose, frequency=freq))
    return out


SOAP = {"S": "Subjective", "O": "Objective", "A": "Assessment", "P": "Plan"}


def soap_markdown(lines):
    parts = []
    for ln in lines:
        m = re.match(r"([SOAP]):\s*(.*)", ln)
        parts.append(f"**{SOAP[m.group(1)]}:**  \n{m.group(2)}" if m else ln)
    return "\n\n".join(parts)


# ---------------------------------------------------------------- display slices
def display_slices(text, us):
    """Cut the raw patient text at each unit's start, so the slices rebuild the text exactly
    (the "..." that units() drops stays in the slice before it)."""
    starts, pos = [], 0
    for u in us:
        i = text.find(u, pos)
        if i < 0:
            raise ValueError(f"unit not found in turn text: {u!r}")
        starts.append(i); pos = i + len(u)
    if not starts:
        return []
    starts[0] = 0
    return [text[a:b].strip() for a, b in zip(starts, starts[1:] + [len(text)])]


def nan_none(x, nd=4):
    return None if x is None or np.isnan(x) else round(float(x), nd)


# ---------------------------------------------------------------- scoring
def score_session(vecs):
    """Cumulative and static cosine per unit, as in coherence_simcse._score_with."""
    allv = np.array(vecs)
    cent = allv.mean(0)
    stat = [cos(v, cent) for v in allv]
    cum = [np.nan] + [cos(allv[k], allv[:k].mean(0)) for k in range(1, len(allv))]
    return cum, stat


def shuffled_baseline(vecs, n, rng):
    means = []
    for _ in range(n):
        perm = [vecs[i] for i in rng.permutation(len(vecs))]
        cum, _ = score_session(perm)
        means.append(np.nanmean(cum[1:]))
    return np.array(means)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--shuffles", type=int, default=20)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--out", default=FE_DATA, help="frontend src/data folder")
    args = ap.parse_args(argv)
    rng = np.random.default_rng(args.seed)

    personas = json.load(open(os.path.join(HERE, "personas_synthetic.json"), encoding="utf-8"))
    files = sorted(glob.glob(os.path.join(HERE, "SYN-P0*_annotated.txt")))
    patients = [(f, parse(f), parse_notes(f)) for f in files]

    # embed every unit once (clinician units only feed the reference check's QA metric)
    texts = sorted({u for _, encs, _ in patients for e in encs for t in e["turns"]
                    for u in units(t["pat"]) + (units(t["clin"]) if t["clin"] else [])})
    embed = make_embedder("spacy", texts)
    V = dict(zip(texts, embed(texts)))
    import spacy
    method = dict(
        package=f"spaCy {spacy.__version__} + en_core_web_lg {spacy.load('en_core_web_lg').meta['version']}",
        embedding="mean of spaCy en_core_web_lg word vectors, stop words and punctuation removed",
        sentence_split="untrained NLTK Punkt sentences of patient speech, also split at '...'",
        computed_on=dt.date.today().isoformat(),
        script="BE-mh-narrative-dashboard/synthetic/build_synthetic_patients.py",
    )

    records, all_cum = [], []
    for path, encs, notes in patients:
        pid = encs[0]["pid"]
        persona = personas[pid]
        coh_encs, sessions = {}, []
        for e, nt in zip(encs, notes):
            turn_units = [units(t["pat"]) for t in e["turns"]]
            flat = [(ti, u) for ti, us in enumerate(turn_units) for u in us]
            vecs = [V[u] for _, u in flat]
            cum, stat = score_session(vecs)
            cum_mean = float(np.nanmean(cum[1:])); stat_mean = float(np.nanmean(stat))
            shuf = shuffled_baseline(vecs, args.shuffles, rng)
            all_cum += [c for c in cum if not np.isnan(c)]

            k, turns = 0, []
            for ti, t in enumerate(e["turns"]):
                us = turn_units[ti]
                slices = display_slices(t["pat"], us)
                sent = []
                for j, (u, s) in enumerate(zip(us, slices)):
                    sent.append(dict(text=s, score=nan_none(cum[k + j]), static=nan_none(stat[k + j]),
                                     words=len(re.findall(r"[A-Za-z0-9']+", u))))
                if not us:  # a turn with no scorable unit still shows its text
                    sent.append(dict(text=t["pat"], score=None, static=None, words=0))
                k += len(us)
                turns.append(dict(labels=[l for l in t["labels"] if l != "none"], sentences=sent))

            coh_encs[e["date"]] = dict(
                measure="spacy_cumulative_centroid",
                label="cumulative coherence (each sentence vs the mean of earlier sentences)",
                score_axis="Cosine vs mean of earlier sentences",
                compared_with="the mean of all earlier patient sentences in the session",
                description=("Cosine similarity between each patient sentence and the mean of all earlier "
                             "patient sentences in the session (clinician speech is not scored). Higher = more "
                             "coherent. The first sentence, and sentences of only stop words, have no score."),
                method=method,
                session_mean=round(cum_mean, 4),
                static_mean=round(stat_mean, 4),
                shuffled_baseline_mean=round(float(shuf.mean()), 4),
                shuffles=dict(n=args.shuffles, beaten=int((cum_mean > shuf).sum()), seed=args.seed),
                intended_tald=dict(score=e["tald"], scale="TALD derailment 0-4, higher = more derailed",
                                   caveat="Author's intended severity when writing the synthetic transcript, not a clinician rating."),
                phase=e["phase"],
                turns=turns,
            )
            sessions.append(dict(
                encounter_id=e["n"],
                encounter_date=e["date"],
                transcript=[dict(clinician=t["clin"], patient=t["pat"]) for t in e["turns"]],
                medication=nt["meds"],
                clinical_note=soap_markdown(nt["note"]),
            ))
        records.append((pid, persona, sessions, coh_encs, path))

    # check against coherence_simcse.py's own encounter means
    check = _reference_means(patients, V)
    for pid, _, _, coh, _ in records:
        for date, c in coh.items():
            ref = check[(pid, date)]
            if abs(c["session_mean"] - ref["cumulative_mean"]) > 1e-4 or abs(c["static_mean"] - ref["static_mean"]) > 1e-4:
                sys.exit(f"{pid} {date}: means differ from coherence_simcse.py {ref} vs "
                         f"{c['session_mean']}, {c['static_mean']}")

    q = np.quantile(all_cum, [0.2, 0.4, 0.6, 0.8]).round(2).tolist()
    os.makedirs(os.path.join(args.out, "coherence"), exist_ok=True)
    os.makedirs(os.path.join(args.out, "synthetic"), exist_ok=True)
    reg = []
    for pid, p, sessions, coh, path in records:
        for c in coh.values():
            c["tint_thresholds"] = q
        mind = dict(
            overview=overview(p, sessions),
            insights=[], last_encounter=[], survey_raw=[], suggest_activity=[], passive_data_raw=[],
            session_subjective_info=sessions,
            metadata=dict(synthetic=True, source=os.path.basename(path)),
        )
        _dump(mind, os.path.join(args.out, f"{pid}.json"))
        _dump(dict(patient_id=pid, patient_name=p["name"], synthetic=True, encounters=coh),
              os.path.join(args.out, "coherence", f"{pid}.json"))
        reg.append((pid, p["name"]))
        print(pid, p["name"], {d: (c["session_mean"], c["static_mean"]) for d, c in coh.items()})
    _write_registry(reg, os.path.join(args.out, "synthetic", "index.ts"))
    print("tint thresholds (pooled quintiles of cumulative scores):", q)


def _reference_means(patients, V):
    """coherence_simcse._score_with on the same vectors, keyed by (pid, date)."""
    from coherence_simcse import _score_with
    out = {}
    for _, encs, _ in patients:
        rows, _ = _score_with(encs, V.__getitem__)
        for e, r in zip(encs, rows):
            out[(e["pid"], e["date"])] = r
    return out


def overview(p, sessions):
    first, last = sessions[0]["encounter_date"], sessions[-1]["encounter_date"]
    return dict(
        basicInfoCard=dict(name=p["name"], ethnicity=p["ethnicity"], gender=p["gender"], age=p["age"],
                           income="Not recorded", occupation=p["occupation"], generation="Not recorded"),
        infoCards=[
            dict(icon="history", overviewHeadTitle="Synthetic Record",
                 cardContent=dict(folded="Synthetic patient for coherence-pipeline testing; not real patient speech.",
                                  expanded=("ALL CONTENT IS SYNTHETIC. Patient, events, notes and medications are "
                                            "invented. Severity labels are the author's intent when writing, not "
                                            "clinician ratings. Use for pipeline testing and demos, not for "
                                            "validating clinical accuracy."))),
            dict(icon="history", overviewHeadTitle="Medical History",
                 cardContent=dict(folded=p["diagnosis_trajectory"], expanded=p["diagnosis_trajectory"])),
            dict(icon="history", overviewHeadTitle="Sessions Recap",
                 cardContent=dict(folded=f"{len(sessions)} encounters, {first} to {last}; trajectory {p['trajectory']}.",
                                  expanded=p["description"])),
        ],
        clinicalHistory=dict(physical="Not recorded", psychological=p["diagnosis_trajectory"]),
    )


def _dump(obj, path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")


def _write_registry(reg, path):
    lines = ["// Generated by BE-mh-narrative-dashboard/synthetic/build_synthetic_patients.py. Do not edit.",
             "// ALL CONTENT IS SYNTHETIC.", ""]
    for pid, _ in reg:
        v = pid.replace("-", "_")
        lines += [f'import {v} from "@/data/{pid}.json";',
                  f'import {v}_coherence from "@/data/coherence/{pid}.json";']
    lines += ["", "export const syntheticPatients = ["]
    for pid, name in reg:
        v = pid.replace("-", "_")
        lines.append(f'  {{ id: "{pid}", name: "{name}", firstName: "{name.split()[0]}", data: {v}, coherence: {v}_coherence }},')
    lines += ["];", ""]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main()
