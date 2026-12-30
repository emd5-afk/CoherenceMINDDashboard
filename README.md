# CoherenceMINDDashboard

Coherence scores of clinical interviews, shown to clinicians on a MIND-style dashboard.

Team 16, Nucleate PNW x CDL Seattle: Women's Health Research Acceleration Challenge (December 4 to 6, 2026).
Erin Doherty, Shuhoa Wei, Hoa Trinh, Xin Zhang. University of Washington and Oregon Health & Science University.

> **Research prototype. Every patient in this repository is synthetic. Not for clinical use.**

## What this project does

A coherence score measures how closely the things a person says connect to one another. This project computes coherence scores from the patient's side of a clinical conversation and shows them to a clinician next to the transcript, so changes from one visit to the next are easy to see. Our focus is women in the weeks after birth who are at high risk of postpartum psychosis.

## Try it

| Demo | Link |
|---|---|
| MIND dashboard with a Coherence Scores tab | https://emd5-afk.github.io/CoherenceMINDDashboard/ |
| Postpartum check-in dashboard (10 synthetic women, 30 check-ins) | https://emd5-afk.github.io/CoherenceMINDDashboard/postpartum-demo/index.html |

## Saving your work and the public demos

The GitHub repository is the permanent copy of this project. If you are working in a temporary workspace (such as a Codespace), commit and push your changes to GitHub before the workspace is deleted; uncommitted changes left only in that workspace can be lost.

The public demo URLs above are hosted by GitHub Pages, not by your workspace. Deleting a workspace does not take them down. They stay available while the repository and its Pages site remain available; publishing a new version updates the existing URLs. To publish frontend changes, follow the deployment steps in `FE-mh-narrative-dashboard/README.md`.

## What is in this repository

| Folder | Contents | How to run or inspect |
|---|---|---|
| `FE-mh-narrative-dashboard/` | The dashboard frontend (MIND and the FACT baseline) with the added Coherence Scores tab. | `FE-mh-narrative-dashboard/README.md` |
| `BE-mh-narrative-dashboard/` | The MIND computation pipeline. | `BE-mh-narrative-dashboard/README.md` |
| `BE-mh-narrative-dashboard/synthetic/` | Synthetic psychosis patients, the coherence scoring pipeline and the comparison of embedding models and metrics. | `BE-mh-narrative-dashboard/synthetic/README.md` |
| `postpartum-demo/` | Self-contained postpartum demo: synthetic check-ins (example input), scored output, scoring code and a single-file dashboard. | `postpartum-demo/README.md` |

## Quick start

- **Just look:** open either demo link above.
- **Postpartum demo, offline:** download `postpartum-demo/index.html` and open it in a browser.
- **Re-run the postpartum scoring:** follow "How to run it yourself" in `postpartum-demo/README.md` (two commands).
- **Run the full dashboard locally:** `cd FE-mh-narrative-dashboard && npm install && npm run dev`.

## Example input and output

- Input: `postpartum-demo/data/checkins_input.json` (clinician questions and patient answers).
- Output: `postpartum-demo/data/checkins_scored.json` (a score for every patient sentence, session summaries and plain-language observations) and `postpartum-demo/data/session_scores.csv`.

Results, a failure analysis and limits are in `postpartum-demo/README.md`.

## Credits and license

This work builds on the MIND dashboard by Zou et al. (CHI 2026, https://sea-lab.space/MIND/, code at https://github.com/sea-lab-space/MIND). Thanks to Dr. Xu at Columbia, a UW Information School PhD, who created the MIND dashboard with synthetic patients. Coherence scoring follows the approach of TARDIS (Xu et al., J Biomed Inform 2022).

See `LICENSE`.
