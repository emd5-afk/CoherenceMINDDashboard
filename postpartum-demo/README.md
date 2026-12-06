# Postpartum coherence dashboard (synthetic demo)

A small, self-contained prototype for the Nucleate PNW x CDL Seattle Women's Health Research Acceleration Challenge (Team 16, December 2026).

It scores how closely each sentence a new mother says connects to the sentence before it, across short check-ins in the first weeks after birth, and shows the result to a clinician as a plain-language observation with the passages behind it.

> **All ten patients and all 30 transcripts are synthetic.** They were written for this prototype and do not describe real people. This is a research prototype. It is not a clinical tool and it does not diagnose anything.

**Live demo:** https://emd5-afk.github.io/CoherenceMINDDashboard/postpartum-demo/index.html
**Offline:** download `index.html` from this folder and open it in any browser. No install or server is needed.

## What is in this folder

| Path | What it is |
|---|---|
| `index.html` | The dashboard. One self-contained file. |
| `data/checkins_input.json` | **Example input.** 10 synthetic patients x 3 check-ins, as clinician questions and patient answers. |
| `data/checkins_scored.json` | **Example output.** The same check-ins with a score for every sentence, session summaries and readings. |
| `data/session_scores.csv` | One row per check-in (the table shown below). |
| `data/extra/` | The first synthetic set (24 transcripts with designed severity levels) and its rough check. Not used by the dashboard. |
| `code/score_checkins.py` | Turns the input file into the output file. |
| `code/build_site.py` | Puts the output file into `code/site_template.html` to make `index.html`. |
| `requirements.txt` | Python packages. |

## How to inspect it (no install)

1. Open the live demo link, or open `index.html` in a browser.
2. Choose **Open the dashboard**, then pick a patient at the top.
3. Pick a check-in date on the left. The newest one opens first.
4. Read the observation at the top, then the chart and the shaded transcript below it. Click a point on the chart to see the two sentences behind it.
5. The **All check-ins** tab lists every scored check-in. **How it works** explains the score and its limits.

A good first example is Maya Torres: compare her check-ins on day 3, day 6 and day 9.

## How to run it yourself

Python 3.10 or newer.

```bash
cd postpartum-demo
pip install -r requirements.txt
python -m spacy download en_core_web_md

python code/score_checkins.py --input data/checkins_input.json \
    --output data/checkins_scored.json --csv data/session_scores.csv
python code/build_site.py --scored data/checkins_scored.json \
    --template code/site_template.html --output index.html
```

Then open `index.html`. Running these two commands on the files in this folder reproduces the published dashboard exactly (checked on 2026-12-06: 870 fields compared, 0 differences).

To try your own transcript, add a patient to `data/checkins_input.json` in the same shape and run both commands again.

## Example input and output

Input: one question and answer from Maya Torres, day 9 (`data/checkins_input.json`).

```json
{
  "clinician": "Thanks for telling me. One last question. What are you hoping for in the coming week?",
  "patient": "This week the lion gets his name written in the sky, that is Thursday, or it was Thursday. I have to finish the wall before they paint over it. Doctors weigh him, but you cannot weigh light. I am hoping, hoping, hopping, I used to hop down the stairs as a girl. What was the question?"
}
```

Output: the same answer, scored sentence by sentence (`data/checkins_scored.json`). `s` is the score against the previous sentence. The first sentence of an answer has no score.

```json
{
  "sents": [
    {
      "t": "This week the lion gets his name written in the sky, that is Thursday, or it was Thursday.",
      "s": null,
      "short": false
    },
    {
      "t": "I have to finish the wall before they paint over it.",
      "s": 0.209,
      "short": false
    },
    {
      "t": "Doctors weigh him, but you cannot weigh light.",
      "s": 0.462,
      "short": false
    },
    {
      "t": "I am hoping, hoping, hopping, I used to hop down the stairs as a girl.",
      "s": 0.264,
      "short": false
    },
    {
      "t": "What was the question?",
      "s": 0.267,
      "short": true
    }
  ],
  "mean": 0.301
}
```

Output: the observation the dashboard shows for that check-in.

```json
{
  "badge": "POSSIBLE SIGNS",
  "lead": "Possible signs of disorganized speech.",
  "meaning": "Her sentences follow from one another much less than at her first check-in. The drop is larger than the usual variation between check-ins.",
  "speech": "She is talking more than at her first check-in (62 words per answer, up from 46).",
  "numbers": "Average score 0.46, compared with 0.56 at her first check-in on 2026-10-08.",
  "compare": "10 of 29 sentence pairs scored below 0.35; at her first check-in, 0 of 22."
}
```

## How the score works

1. Only the patient's answers are scored.
2. Each answer is split into sentences.
3. Each sentence becomes a list of numbers that stands for its meaning (the average of the word vectors of its content words).
4. Each sentence is compared with the sentence before it in the same answer. The score runs from 0 to 1, and higher means closer in meaning.
5. A check-in's average is compared with the same woman's first check-in.

The reading is chosen from how far the average dropped, measured against the variation expected between two check-ins of this length (z, in standard errors of the difference):

| Change from her first check-in | Reading shown |
|---|---|
| z of -2 or lower | Possible signs of disorganized speech |
| z between -2 and -1 | Slightly less connected speech |
| anything else | No signs of disorganized speech |

A separate line appears when she says at least 20% more or less per answer than at her first check-in.

These cut-offs are statistical conventions. They have not been tested against clinicians' ratings. The reading describes speech. By the team's decision it gives no diagnosis, no risk label and no suggested action.

## Test cases and results

**Cases.** 10 synthetic women at high risk of postpartum psychosis, 3 check-ins each (30 check-ins, 20 of them after the first). Each check-in uses the same seven clinician questions.

| Synthetic scenario | Patients |
|---|---|
| Postpartum psychosis (4) | Maya (manic type), Priya (confusion), Aaliyah (suspicion), Jess (depressive type) |
| Stayed well (3) | Erin (exhausted), Naomi, Tanya (naturally talkative) |
| Other condition (3) | Dana (postpartum depression), Sarah (postpartum anxiety), Hannah (elevated mood that settles) |

**Comparison.** Each check-in is compared with the same woman's first check-in. There is no comparison with human raters yet.

**Readings for the 20 later check-ins.**

| Scenario | Possible signs | Slight change | No signs |
|---|---|---|---|
| Postpartum psychosis (8) | 3 | 1 | 4 |
| Stayed well (6) | 0 | 3 | 3 |
| Other condition (6) | 0 | 1 | 5 |

- The three "possible signs" are the final check-ins of Maya, Priya and Aaliyah, whose averages fell to 0.46, 0.44 and 0.41. First check-ins ranged from 0.49 to 0.61.
- No check-in from the six women without psychosis reads as "possible signs". Four read as "slight change".

**Every check-in.**

| Patient | Scenario | Day | Average score | Change from first | z | Words per answer | Reading |
|---|---|---|---|---|---|---|---|
| Maya Torres | Postpartum psychosis | 3 | 0.56 | – | – | 46 | Starting point |
| Maya Torres | Postpartum psychosis | 6 | 0.60 | 0.03 | 0.86 | 61 | No signs |
| Maya Torres | Postpartum psychosis | 9 | 0.46 | -0.10 | -2.54 | 62 | Possible signs |
| Priya Nair | Postpartum psychosis | 4 | 0.57 | – | – | 43 | Starting point |
| Priya Nair | Postpartum psychosis | 7 | 0.56 | -0.01 | -0.16 | 53 | No signs |
| Priya Nair | Postpartum psychosis | 10 | 0.44 | -0.13 | -2.37 | 48 | Possible signs |
| Aaliyah Brooks | Postpartum psychosis | 3 | 0.54 | – | – | 41 | Starting point |
| Aaliyah Brooks | Postpartum psychosis | 6 | 0.52 | -0.02 | -0.39 | 52 | No signs |
| Aaliyah Brooks | Postpartum psychosis | 9 | 0.41 | -0.12 | -2.47 | 55 | Possible signs |
| Jess Morgan | Postpartum psychosis | 5 | 0.57 | – | – | 45 | Starting point |
| Jess Morgan | Postpartum psychosis | 12 | 0.61 | 0.04 | 0.81 | 48 | No signs |
| Jess Morgan | Postpartum psychosis | 16 | 0.47 | -0.09 | -1.76 | 35 | Slight change |
| Erin Walsh | Stayed well | 4 | 0.61 | – | – | 42 | Starting point |
| Erin Walsh | Stayed well | 10 | 0.61 | 0.01 | 0.15 | 50 | No signs |
| Erin Walsh | Stayed well | 17 | 0.55 | -0.06 | -1.33 | 39 | Slight change |
| Naomi Fischer | Stayed well | 3 | 0.54 | – | – | 38 | Starting point |
| Naomi Fischer | Stayed well | 8 | 0.57 | 0.03 | 0.69 | 44 | No signs |
| Naomi Fischer | Stayed well | 14 | 0.52 | -0.01 | -0.32 | 37 | No signs |
| Tanya Reed | Stayed well | 3 | 0.60 | – | – | 44 | Starting point |
| Tanya Reed | Stayed well | 7 | 0.52 | -0.07 | -1.50 | 61 | Slight change |
| Tanya Reed | Stayed well | 12 | 0.51 | -0.09 | -1.75 | 46 | Slight change |
| Dana Kowalski | Other condition | 7 | 0.54 | – | – | 37 | Starting point |
| Dana Kowalski | Other condition | 14 | 0.58 | 0.04 | 0.55 | 36 | No signs |
| Dana Kowalski | Other condition | 21 | 0.59 | 0.05 | 0.93 | 46 | No signs |
| Sarah Bennett | Other condition | 4 | 0.58 | – | – | 43 | Starting point |
| Sarah Bennett | Other condition | 9 | 0.56 | -0.02 | -0.38 | 65 | No signs |
| Sarah Bennett | Other condition | 15 | 0.51 | -0.07 | -1.36 | 38 | Slight change |
| Hannah Lindqvist | Other condition | 4 | 0.49 | – | – | 42 | Starting point |
| Hannah Lindqvist | Other condition | 7 | 0.57 | 0.08 | 1.89 | 64 | No signs |
| Hannah Lindqvist | Other condition | 14 | 0.45 | -0.03 | -0.65 | 41 | No signs |

## Failure analysis

1. **Organized speech with false beliefs is missed.**
   Input: Jess Morgan, day 16 (depressive-type psychosis; short, orderly sentences stating fixed false beliefs).
   Output: "Slightly less connected speech" (z = -1.76), not "possible signs".
   Why: the score measures whether neighboring sentences are about the same thing. It cannot tell whether what she says is true.
   How a user would catch it: the quoted passages and the transcript are shown beside the reading, and the tool is meant to sit next to a clinical interview, not replace it.

2. **The early-warning stage is not picked up by the score.**
   Input: Maya, Priya and Aaliyah at their second check-in (sleeping less, talking more, first odd ideas).
   Output: "No signs" in all three. Maya's average even rose from 0.56 to 0.60.
   Why: early on these women say more, but their sentences still connect. Only the words-per-answer line changes (for Maya, 46 to 61).
   How a user would catch it: the "talking more" line. A real system would need sleep and other signals.

3. **Sentence order barely affects the score.** Shuffling the order of a woman's sentences changes the session average by 0.017 on average across the 30 check-ins. The score mostly reflects how similar neighboring topics are.

4. **Normal variation produces "slight change".** Four of the 12 later check-ins from women without psychosis read as "slight change" (Tanya twice, Erin, Sarah).

## Limits

- The data are synthetic and were written by the same author who knew what each scenario should show. The results show that the tool behaves as designed. They are not evidence that it works on real speech.
- Scores use open spaCy word vectors as a stand-in. The team's own analysis in `BE-mh-narrative-dashboard/synthetic/` found that centroid-based metrics tracked intended severity better than sentence-to-sentence scores, so these check-ins should be re-scored with that pipeline.
- Very short sentences score unreliably. They are flagged and left out of the "lowest pair" figure.
- Three check-ins per woman give only a rough idea of her usual range.
- No real patients, no clinician ratings and no audio. Speech rate, pauses and sleep are not measured.

## Claude's contribution

- **Model:** Claude (Anthropic), used in claude.ai from December 4 to 6, 2026 (Claude Opus 5.5 and Claude Fable 5.2).
- **What Claude did:** literature checks; wrote all synthetic transcripts from a fixed design (same seven questions, three check-ins per woman, named scenarios); wrote the scoring script and the dashboard; ran the scoring and the checks reported here.
- **What Claude did not do:** produce any score by judgment. Every number comes from `code/score_checkins.py`.
- **Human decisions and corrections:** the team chose the population (postpartum women at high risk), removed male patients, removed risk and stoplight labels, removed the words "thought disorder" and all diagnosis hints, and removed suggested next steps so the tool only reports observations.

## Next steps

1. Re-score these check-ins with the team's centroid-based pipeline and compare.
2. Have a clinician rate a blinded subset of the transcripts.
3. Test on real, consented recordings under IRB approval, comparing each woman with her own baseline.
4. Add sleep and amount of speech as separate signals.

## Credits

Built on ideas from the MIND dashboard (Zou et al., CHI 2026; https://sea-lab.space/MIND/) and TARDIS (Xu et al., J Biomed Inform 2022, doi:10.1016/j.jbi.2022.103998). Background on postpartum relapse risk: Wesseloo et al., Am J Psychiatry 2016, doi:10.1176/appi.ajp.2015.15010124.
