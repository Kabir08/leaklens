# Devpost submission draft — LeakLens

> Only the demo video URL remains to be filled in after recording and uploading the video.

## Fields

- **Project name:** LeakLens
- **Tagline:** Zero-install ML data-leakage auditor that proves "too good to be true" accuracy with cross-validated ablation.
- **Category / tracks:** Computer Science & Artificial Intelligence; Mathematics & Physics. Target awards: Technology & AI Innovation, Excellence in Science & Mathematics.
- **Public repo:** [https://github.com/Kabir08/leaklens](https://github.com/Kabir08/leaklens)
- **Live app (GitHub Pages):** [https://kabir08.github.io/leaklens/](https://kabir08.github.io/leaklens/)
- **Demo video (2–5 min):** [TODO: video URL]
- **Built with:** react, typescript, vite, vitest, playwright, html, css

## Elevator pitch

A model that reports 99% accuracy on a tabular dataset is usually leaking. LeakLens runs in the browser, audits a labelled CSV for duplicates, ID-like columns, single-feature shortcuts and train/test contamination, and proves the problem with a counterfactual: remove the culprit column, re-run the same seeded cross-validation, and watch 99.5% fall to 70.6%.

## About the project

### Inspiration

Student ML projects and science-fair entries routinely report accuracy that is too good to be true — a column that was filled in after the outcome, an ID that acts as a row fingerprint, duplicate rows split across train and test, or a label copy hiding among the features. Leakage is not a student-only problem: Kapoor & Narayanan surveyed 17 fields and 329 papers and found 8 types of leakage ([arXiv:2207.07048](https://arxiv.org/abs/2207.07048)). Similar and current tools — [Cleanlab](https://github.com/cleanlab/cleanlab), [Deepchecks](https://github.com/deepchecks/deepchecks), [Great Expectations](https://github.com/great-expectations/great_expectations) and 2026 projects like [TSAuditor](https://github.com/imann128/tsauditor) and [DataCourt](https://github.com/tanjil744/datacourt) — live in Python pipelines and, for most leakage checks, need a trained model or two data splits. We wanted a zero-install lab that a student or judge can open in a browser, drop one CSV into, and get evidence they can argue with.

### What it does

- **Upload or paste a labelled CSV** (or load one of two bundled synthetic demos: a planted leak and a clean control).
- **Deterministic checks:** exact duplicate rows, duplicate features, constant columns, ID-like columns, single-feature shortcuts (compared against 30 seeded label permutations), train/test overlap when a split column is present, and class imbalance.
- **Evidence loop:** a from-scratch CART decision tree is evaluated with seeded stratified k-fold cross-validation; every feature is then removed in turn and the identical CV is re-run. The report shows baseline accuracy ± bootstrap CI, each feature's accuracy drop ± paired bootstrap CI, and flags features whose removal costs ≥ 10 points with a CI above zero.
- **One-screen verdict:** "Leak detected / Suspicious signals / No strong leakage signals", ranked findings with severity, plain-English why, evidence numbers and a concrete fix.
- **Exports:** a deterministic JSON report and a cleaned CSV (drops checked columns and duplicate rows; never the target).
- **In-app methodology:** an always-available Methodology section on the site documents the exact structural rules, decision thresholds, probe model, k-fold and permutation-null design, paired-bootstrap ablation, verdict logic, determinism/privacy guarantees and limits; every finding links to the rule that produced it.

On the planted-leak demo: baseline CV accuracy 99.5% (95% CI 98.9–100.0%) drops to 70.6% when `batch_code` is removed — a 28.9-point fall (95% CI +25.3 to +32.6 pp). `batch_code` is also flagged as a single-feature shortcut (99.5% alone vs 53.5% under shuffled labels), `sample_id` is flagged as ID-like, and 36/636 rows are exact duplicates. On the clean control — same generator without the leak columns, same thresholds — baseline CV is 65.3% (95% CI 61.7–68.8%), no feature's removal reaches the 10-point flag, and the verdict is `no_strong_signals`.

### How it compares to similar and current solutions

Snapshot accessed **2026-12-18**; not a head-to-head benchmark. Capability matrix, full source list, evidence figure and decision tree: [`docs/comparison.md`](https://github.com/Kabir08/leaklens/blob/main/docs/comparison.md).

| Tool (source) | What it does / key numbers | How LeakLens differs |
|---|---|---|
| **LeakLens** (measured by `tests/fixtures.test.ts`, seed 42, k=5) | 0 installs, 1 CSV, no user model; 20,000 rows × 200 cols × 10 MB; 8 checks; planted demo **99.5% → 70.6%** without `batch_code` (**−28.9 pp**, 95% CI +25.3 to +32.6); clean control **65.3%**, 0 high/medium findings | — |
| [Cleanlab](https://github.com/cleanlab/cleanlab) ([docs](https://docs.cleanlab.ai/stable/cleanlab/datalab/guide/issue_type_description.html)) | 11.8k stars; Python 3.10+; 8 Datalab issue types (7 default); label/near-dup checks need `pred_probs`, `features` or `knn_graph` | Python + your model/features; detects near-duplicates and label errors; no counterfactual ablation CI in reviewed docs |
| [Deepchecks](https://github.com/deepchecks/deepchecks) ([checks](https://docs.deepchecks.com/stable/tabular/auto_checks/train_test_validation/index.html)) | 4.1k stars; AGPL-3.0; `pip install deepchecks`; 15 data-integrity + 12 train-test checks incl. index/date/sample-mix leakage | Broader leakage checks, but Python/DataFrame pipeline; LeakLens is zero-install, single CSV, ablation proof |
| [Great Expectations](https://github.com/great-expectations/great_expectations) | 12.0k stars; Apache-2.0; general data-quality expectations; no dedicated ML-leakage expectation located in reviewed gallery/docs | GX validates authored expectations; LeakLens has a built-in leakage audit with no expectation code |
| [TSAuditor](https://github.com/imann128/tsauditor) ([docs](https://tsauditor.readthedocs.io/en/stable/)) | 2026 Python library; 20 stars; 5 leakage detectors (LEK001–005), 7 structural, 3 anomaly, 2 validity, 4 panel checks | Time-series/pandas focus; LeakLens is browser-first general tabular classification with ablation CI |
| [DataCourt](https://github.com/tanjil744/datacourt) | Dec 2026 Python local GUI; 7 scenarios, 5 roles, 3 classifiers, 2 clean controls; needs fitted sklearn model + train/test CSVs, binary numeric; proxy threshold ≥ 0.97 | Closest current work (same evidence/clean-control idea) but needs Python + fitted model + 2 splits; LeakLens needs 1 CSV, no model, 2–20 classes with categoricals, runs offline in the browser |

Research context: 17 fields / 329 papers / 8 leakage types ([Kapoor & Narayanan](https://arxiv.org/abs/2207.07048)); formulation/detection/avoidance taxonomy ([Kaufman et al., ACM TKDD 2012](https://doi.org/10.1145/2382577.2382579)). The honest difference is **deployment + evidence workflow**, not more leakage types: LeakLens is exact-duplicate only and classification-only, one probe model.

### How we built it

- **Engine first, UI second.** Pure TypeScript modules under `src/engine/` implement the RFC 4180 CSV parser and type inference, the Gini CART tree (depth 6, deterministic tie-breaks, missing-value routing), stratified seeded k-fold CV with bootstrap CIs, the permutation null for single-feature shortcuts, paired-bootstrap ablation, structural checks, ranking/verdict and exports.
- **Determinism by construction.** One explicit seed feeds named RNG streams (FNV-1a + mulberry32) for folds, permutations and resamples. No `Math.random`, no clock in the report; identical inputs produce a byte-identical JSON report.
- **No network at runtime.** React + Vite static site with no backend, no APIs, no fonts/CDNs; the demos are embedded strings. The production build injects `Content-Security-Policy: connect-src 'none'`, and the Playwright test fails on any external request.
- **Tests as the gate.** 42 Vitest tests cover the parser, tree, CV/bootstrap, every structural check, tiny/continuous/missing/malformed inputs, cleaned CSV quoting, determinism, seed stability, and the acceptance contract (planted leak flagged with an ablation delta; clean control not flagged at the same thresholds). A Playwright Chromium smoke test drives the built app end-to-end, including a parsed JSON download.
- **Synthetic, reproducible fixtures.** `scripts/generate-fixtures.mjs` generates both demo CSVs with fixed seeds: 600 clean rows with a logistic signal, and a 636-row planted version with `sample_id`, `batch_code = outcome × 10 + noise` and 36 duplicate rows.

### Challenges we ran into

- **Thresholds that do not cry wolf.** A 5-point ablation threshold flagged a legitimate feature on the clean control; we raised the flag to ≥ 10 points with a paired bootstrap CI above zero, kept the high bar at 15 points, and locked the clean-control test to the same thresholds as the leak test.
- **ID-like detection with duplicate rows.** Duplicate copies lower a column's raw uniqueness, hiding identifiers; we compute uniqueness on distinct rows while keeping identifier-pattern rules (name hint, consecutive integers, prefixed numbers) so ordinary continuous columns are not flagged.
- **Greedy trees cannot split pure XOR.** A Gini-greedy tree has zero gain at the root of XOR; the tests now model a conditional depth-2 interaction and assert that a zero-gain feature never produces a split.
- **Offline guarantees.** Fetching the bundled demos would violate `connect-src 'none'`, so the generator emits the CSVs both as downloadable files and as bundled string constants.

### Accomplishments we are proud of

- A real, from-scratch analysis engine with zero ML/statistics dependencies: parser, CART tree, stratified CV, bootstrap CIs, permutation null and paired ablation.
- A clean-control acceptance test that proves the detector is not just flagging everything.
- Byte-for-byte deterministic reports and a CSP that makes "nothing leaves your browser" enforced rather than promised.
- A vivid, honest demo: 99.5% → 70.6% with the culprit named and a fix attached.

### What we learned

- The most convincing leakage claim is counterfactual: same data, same folds, same seed, one column removed.
- Statistical guardrails (permutation null, paired CI, low-confidence state, continuous-target rejection) matter as much as the happy path.
- Determinism is a feature: it makes results testable and makes the exported evidence auditable.

### What's next

- Near-duplicate and entity-group leakage detection (dedupe by fuzzy fingerprints, group-aware splits).
- Regression targets and additional probe models (logistic baseline, k-NN) behind the same ablation loop.
- A "teacher mode" that injects a seeded leak into a clean CSV for classroom exercises, and shareable report links that stay fully client-side.

## Acknowledgments

Built with React, Vite, TypeScript, Vitest and Playwright (open-source). All demo data is synthetic and generated by a seeded script. An AI coding assistant (Kilo) was used in development; the app makes no AI or API calls at runtime and runs fully offline with a `connect-src 'none'` CSP. No prior-project or boilerplate code was reused. Full list: `ACKNOWLEDGMENTS.md` in the repo.

## Video script (2–5 minutes)

| Time | Beat |
|---|---|
| 0:00 | Hook: "This model says 99.5% accuracy. It's leaking. Here's the proof." Show the app landing page. |
| 0:20 | Load `planted-leak.csv`; point out 636 rows × 8 columns, target auto-selected `outcome`. Run audit. |
| 0:45 | Verdict "Leak detected"; findings: single-feature shortcut, ID-like `sample_id`, 36 duplicate rows. |
| 1:15 | Show the ablation chart and numbers: 99.5% → 70.6%, −28.9 pp, CI +25.3 to +32.6 pp. Explain how it's computed (same seed, same folds, one feature removed, paired bootstrap CI). |
| 1:40 | Drop `batch_code` (already checked), export cleaned CSV and JSON report; show the report fields. |
| 2:00 | Load `clean-control.csv`, run audit: 65.3% baseline, no findings, no flags at the same thresholds. "It doesn't just shout leak." |
| 2:25 | Method + guarantees: from-scratch parser/tree/CV/stats, deterministic seed, CSP `connect-src 'none'`, tests (42 unit + Playwright e2e). |
| 2:50 | Limits (evidence not proof; classification only; exact duplicates only; small-sample warnings); how it compares with current tools (Cleanlab, Deepchecks, Great Expectations, TSAuditor, DataCourt) with dated numbers in `docs/comparison.md`; link to repo and live app. |
