"""Coherence scoring of synthetic psychosis transcripts (SYN-P01..P03).

Pipeline per README ("Coherence scoring"), re-implemented:
  - patient speech only; units = untrained NLTK Punkt sentences, also split at "..."
  - metrics: sequential (consecutive units within a patient turn), static centroid,
    cumulative centroid (unit vs mean of preceding units), question-answer cosine
    (clinician turn vs reply; a turn's vector = mean of its unit vectors)
  - encounter aggregation: mean and minimum
  - Spearman vs intended TALD derailment; consecutive-visit direction; turn-level AUC

Usage (put the SYN-P0*.txt transcripts in the same folder as this script):
  pip install nltk scikit-learn scipy pandas torch transformers sentence-transformers spacy
  python -m spacy download en_core_web_lg          # only for the spaCy check
  python coherence_simcse.py out simcse-sup simcse-unsup mpnet spacy
(The spaCy run checks that this rebuild reproduces README run 1; it was not
tested against it yet. Offline smoke test: python coherence_simcse.py out tfidf)
Writes out/encounter_scores.csv, out/turn_scores.csv, out/summary_encounter.csv,
out/summary_turn_auc.csv. Needs network access to huggingface.co for the
transformer models. MODEL in: tfidf (offline smoke test), spacy, simcse-sup,
simcse-unsup, mpnet.

Choices not fixed by the README (mine): a turn's vector for question-answer
cosine is the mean of its unit vectors; encounter means pool all units/pairs
in the encounter; turn-level AUC compares turns with any label vs "none",
scoring each turn by the mean of its units' values; units whose vector is all
zeros (e.g. "No." after stop-word removal) get NaN cosines and are skipped.
"""
import sys, os, re, json, glob
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))


# ---------------------------------------------------------------- parsing
def parse(path):
    encs, enc, last_c, last_p = [], None, None, None
    pid = None
    for line in open(path, encoding="utf-8"):
        line = line.rstrip("\n")
        if line.startswith("#PATIENT"):
            pid = re.search(r"id=(\S+)", line).group(1)
        elif line.startswith("#ENCOUNTER"):
            kv = dict(re.findall(r"(\w+)=(\S+)", line))
            enc = dict(pid=pid, n=int(kv["n"]), date=kv["date"], phase=kv["phase"],
                       tald=float(kv["tald_derailment"]), p2=float(kv["panss_p2"]),
                       p3=float(kv["panss_p3"]), turns=[])
            encs.append(enc)
        elif line.startswith("#NOTE") or line.startswith("#END"):
            enc = enc if line.startswith("#NOTE") else None
            if line.startswith("#NOTE"):
                enc = None
        elif enc is None:
            continue
        elif line.startswith("C: "):
            last_c = line[3:]
        elif line.startswith("P: "):
            enc["turns"].append(dict(clin=last_c, pat=line[3:], labels=[]))
        elif line.startswith("L: "):
            enc["turns"][-1]["labels"] = [x.strip() for x in line[3:].split(",") if x.strip()]
    return encs


# ---------------------------------------------------------------- segmentation
_punkt = None
def units(text):
    global _punkt
    if _punkt is None:
        from nltk.tokenize.punkt import PunktSentenceTokenizer
        _punkt = PunktSentenceTokenizer()  # untrained
    out = []
    for s in _punkt.tokenize(text):
        for piece in re.split(r"\.\.\.|…", s):
            piece = piece.strip()
            if re.search(r"[A-Za-z0-9]", piece):
                out.append(piece)
    return out


# ---------------------------------------------------------------- embedders
def make_embedder(name, all_texts):
    if name == "tfidf":  # local smoke test only
        from sklearn.feature_extraction.text import TfidfVectorizer
        v = TfidfVectorizer(stop_words="english").fit(all_texts)
        return lambda xs: v.transform(xs).toarray()
    if name == "spacy":
        import spacy
        nlp = spacy.load("en_core_web_lg")
        def f(xs):
            out = []
            for d in nlp.pipe(xs):
                vs = [t.vector for t in d if t.has_vector and not t.is_stop and not t.is_punct and not t.is_space]
                out.append(np.mean(vs, 0) if vs else np.zeros(nlp.vocab.vectors_length))
            return np.array(out)
        return f
    if name in ("simcse-sup", "simcse-unsup"):
        import torch
        from transformers import AutoTokenizer, AutoModel
        rid = {"simcse-sup": "princeton-nlp/sup-simcse-bert-base-uncased",
               "simcse-unsup": "princeton-nlp/unsup-simcse-bert-base-uncased"}[name]
        tok = AutoTokenizer.from_pretrained(rid); mod = AutoModel.from_pretrained(rid).eval()
        def f(xs):
            out = []
            with torch.no_grad():
                for i in range(0, len(xs), 32):
                    b = tok(xs[i:i + 32], padding=True, truncation=True, max_length=128, return_tensors="pt")
                    o = mod(**b)
                    # sup: pooler output (MLP over CLS); unsup: CLS without MLP (SimCSE paper usage)
                    e = o.pooler_output if name == "simcse-sup" else o.last_hidden_state[:, 0]
                    out.append(e.numpy())
            return np.vstack(out)
        return f
    if name == "mpnet":
        from sentence_transformers import SentenceTransformer
        m = SentenceTransformer("sentence-transformers/all-mpnet-base-v2")  # mean pooling
        return lambda xs: m.encode(xs, batch_size=32, convert_to_numpy=True)
    raise ValueError(name)


def cos(a, b):
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    return float(a @ b / (na * nb)) if na > 0 and nb > 0 else np.nan


# ---------------------------------------------------------------- metrics
def main(outdir, models):
    import pandas as pd
    os.makedirs(outdir, exist_ok=True)
    encs = []
    for p in sorted(glob.glob(os.path.join(HERE, "SYN-P0*.txt"))):
        encs += parse(p)
    texts = set()
    for e in encs:
        for t in e["turns"]:
            texts.update(units(t["pat"]))
            if t["clin"]:
                texts.update(units(t["clin"]))
    texts = sorted(texts)
    print(f"encounters={len(encs)} turns={sum(len(e['turns']) for e in encs)} unique_units={len(texts)}")
    E, T = [], []
    for m in models:
        f = make_embedder(m, texts)
        M = f(texts)
        lookup = dict(zip(texts, M))
        er, tr = _score_with(encs, lookup.__getitem__)
        for r in er: r["model"] = m
        for r in tr: r["model"] = m
        E += er; T += tr
        print(m, "dim", M.shape[1], "done")
    pd.DataFrame(E).to_csv(os.path.join(outdir, "encounter_scores.csv"), index=False)
    pd.DataFrame(T).to_csv(os.path.join(outdir, "turn_scores.csv"), index=False)


def _score_with(encs, V):
    enc_rows, turn_rows = [], []
    for e in encs:
        U, seq, qa, tdat = [], [], [], []
        for ti, t in enumerate(e["turns"]):
            pu = units(t["pat"]); cu = units(t["clin"]) if t["clin"] else []
            pv = [V(u) for u in pu]
            U += [(ti, v) for v in pv]
            s = [cos(pv[i], pv[i + 1]) for i in range(len(pv) - 1)]
            seq += s
            q = cos(np.mean([V(u) for u in cu], 0), np.mean(pv, 0)) if cu and pv else np.nan
            qa.append(q)
            tdat.append(dict(n_units=len(pu), seq=float(np.nanmean(s)) if s else np.nan, qa=q))
        allv = np.array([v for _, v in U])
        cent = allv.mean(0)
        stat = [cos(v, cent) for v in allv]
        cum_by_unit = [np.nan] + [cos(allv[k], allv[:k].mean(0)) for k in range(1, len(allv))]
        for ti, t in enumerate(e["turns"]):
            idx = [k for k, (tt, _) in enumerate(U) if tt == ti]
            tdat[ti]["static"] = float(np.nanmean([stat[k] for k in idx])) if idx else np.nan
            c = [cum_by_unit[k] for k in idx if not np.isnan(cum_by_unit[k])]
            tdat[ti]["cumulative"] = float(np.mean(c)) if c else np.nan
            turn_rows.append(dict(pid=e["pid"], n=e["n"], tald=e["tald"], turn=ti + 1,
                                  labels=";".join(t["labels"]), **tdat[ti]))
        r = dict(pid=e["pid"], n=e["n"], phase=e["phase"], tald=e["tald"], n_units=len(allv))
        for nm, xs in [("sequential", seq), ("static", stat), ("cumulative", cum_by_unit[1:]), ("qa", qa)]:
            xs = [x for x in xs if not np.isnan(x)]
            r[nm + "_mean"] = float(np.mean(xs)); r[nm + "_min"] = float(np.min(xs))
        enc_rows.append(r)
    return enc_rows, turn_rows


def summarize(outdir):
    """Spearman vs intended TALD, consecutive-visit direction, turn-level AUC."""
    import pandas as pd
    from scipy.stats import spearmanr
    from sklearn.metrics import roc_auc_score
    E = pd.read_csv(os.path.join(outdir, "encounter_scores.csv"))
    T = pd.read_csv(os.path.join(outdir, "turn_scores.csv"))
    rows = []
    for m, g in E.groupby("model", sort=False):
        g = g.sort_values(["pid", "n"])
        for met in ["static", "cumulative", "qa", "sequential"]:
            for agg in ["mean", "min"]:
                col = f"{met}_{agg}"
                rho, p = spearmanr(g["tald"], g[col])
                ok = tot = 0
                for _, h in g.groupby("pid"):
                    d_t, d_c = np.diff(h["tald"].values), np.diff(h[col].values)
                    tot += len(d_t); ok += int(np.sum(np.sign(d_c) == -np.sign(d_t)))
                rows.append(dict(model=m, metric=met, agg=agg, spearman_rho=rho, p=p,
                                 direction_ok=ok, direction_n=tot))
    S = pd.DataFrame(rows)
    # turn level: any label vs "none"; AUC = P(unlabeled turn scores more coherent)
    T["labeled"] = (T["labels"].fillna("none") != "none").astype(int)
    arows = []
    for m, g in T.groupby("model", sort=False):
        for met in ["static", "cumulative", "qa", "seq"]:
            h = g.dropna(subset=[met])
            arows.append(dict(model=m, turn_score=met, n_turns=len(h), n_labeled=int(h["labeled"].sum()),
                              auc=roc_auc_score(h["labeled"], -h[met])))
    A = pd.DataFrame(arows)
    S.to_csv(os.path.join(outdir, "summary_encounter.csv"), index=False)
    A.to_csv(os.path.join(outdir, "summary_turn_auc.csv"), index=False)
    print(S.round(3).to_string()); print(A.round(3).to_string())
    return S, A


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
    summarize(sys.argv[1])
