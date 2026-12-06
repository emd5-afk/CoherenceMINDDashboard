# Earlier synthetic set (not used by the dashboard)

SYNTHETIC DATA. Not real patients.

- `postpartum_synthetic_transcripts.jsonl` / `.md`: the first 24 synthetic check-ins (6 women x 3 designed levels, plus 6 look-alikes), with the designed level and designed signs for each.
- `sanity_check_coherence_scores.csv`: a rough first check of sentence-to-sentence coherence on those 24 transcripts.

The dashboard uses `../checkins_input.json`, which reuses some of these transcripts and adds new ones.
