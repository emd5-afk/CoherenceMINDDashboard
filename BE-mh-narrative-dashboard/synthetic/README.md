# Synthetic psychosis patients

**ALL CONTENT IS SYNTHETIC.** Patients, speech, events, notes and medications are invented to exercise
the coherence pipeline. Severity labels are the author's intent when writing, not clinician ratings.
Use for pipeline testing and demos, not for validating clinical accuracy.

| id | dashboard name | trajectory | encounters | intended TALD derailment |
|---|---|---|---|---|
| SYN-P01 | Marcus Hale, 23M | clinical high-risk -> first-episode schizophrenia (worsening, nonadherence) | 4 | 0, 1.5, 3, 4 |
| SYN-P02 | Dana Whitfield, 34F | bipolar I: euthymic -> hypomanic -> manic | 3 | 0, 1.5, 3 |
| SYN-P03 | Tom Brennan, 41M | schizoaffective, negative FTD post-discharge -> remission on clozapine | 3 | 2, 1, 0 |

## Files
- `SYN-P0x_<name>_annotated.txt`: transcripts. Per encounter
  `#ENCOUNTER n=.. date=.. phase=.. tald_derailment=.. panss_p2=.. panss_p3=..`, then `C:` (clinician),
  `P:` (patient) and `L:` (comma-separated TLC/TALD labels for that patient turn, or `none`) lines,
  then `#NOTE` (SOAP lines `S:`, `O:`, `A:`, `P:`), `#MEDS` (`date | medication | dosage | frequency`), `#END`.
- `personas_synthetic.json`: one entry per patient id (name, age, gender, ethnicity, occupation,
  diagnosis_trajectory, trajectory, description).
- `coherence_simcse.py`: the scoring pipeline (spaCy, SimCSE sup/unsup, MPNet) used for the model comparison.
- `build_synthetic_patients.py`: writes the dashboard data (below).

## Building the dashboard data
```
pip install nltk spacy numpy
python -m spacy download en_core_web_lg     # 3.8.0 was used
python build_synthetic_patients.py
```
This writes into `FE-mh-narrative-dashboard/src/data/`:
- `SYN-P0x.json`: MIND-shaped patient record (overview from the persona; transcripts, SOAP notes and
  medications per encounter). There are no surveys, passive sensing or LLM insights for these patients,
  so those tabs are empty.
- `coherence/SYN-P0x.json`: per-sentence coherence for the Coherence Scores tab.
- `synthetic/index.ts`: generated registry imported by `data.ts`, `dataConversion.ts` and `coherence.ts`.

To add a patient, add its transcript file and persona here and rerun; nothing in the frontend needs editing.

## Which coherence metric, and why
In the model comparison (10 encounters, Spearman rho vs intended TALD derailment, mean aggregation)
the spaCy centroid metrics were best:

| metric | spaCy | SimCSE-sup | SimCSE-unsup | MPNet |
|---|---|---|---|---|
| static centroid | -0.908 (7/7 visits) | -0.685 | -0.099 | -0.043 |
| cumulative centroid | -0.871 (7/7) | -0.611 | +0.327 | +0.259 |
| question-answer | -0.512 | -0.191 | -0.259 | -0.685 |
| sequential | -0.463 | +0.253 | +0.741 | +0.698 |

The tab plots **cumulative centroid** coherence: each patient sentence vs the mean of all earlier patient
sentences in the session (the first sentence, and sentences made only of stop words, have no score).
The session's **static centroid** mean is shown as a stat card. Units, embedding and cosine are imported
from `coherence_simcse.py` unchanged, and the build stops if its encounter means differ from that script's.

Other values in the tab:
- shuffled-order baseline: mean cumulative score over 20 random orders of the same sentences (seed 0).
  Cumulative centroid coherence barely depends on order, so real and shuffled means sit close together.
- tint bands: pooled quintiles of every synthetic sentence score, so they move when patients are added.
- short fragment: fewer than 5 words; scores on such fragments are noisy.
