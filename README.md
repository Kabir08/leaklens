# LeakLens

**Zero-install, in-browser ML data-leakage and shortcut auditor.**

Upload a labelled CSV and LeakLens tells you whether a model's accuracy is *too good to be true* — and proves each finding with seeded cross-validation and leave-one-feature-out ablation.

> Demo headline on the bundled planted-leak fixture: **99.5% CV accuracy with all features → 70.6% without `batch_code`** (a drop of **28.9 points**, paired bootstrap 95% CI +25.3 to +32.6 pp).

- Everything runs client-side: no backend, no APIs, no accounts, no upload.
- A fixed seed makes every number reproducible; the JSON report is byte-identical for identical inputs.
- Built for **STEM For Tomorrow** (Dec 2026) as original work written during the submission window.

![LeakLens planted-leak audit](docs/screenshots/planted-leak.png)

## Try it

- **Live app (GitHub Pages):** <https://kabir08.github.io/leaklens/>
- **Repository:** <https://github.com/Kabir08/leaklens>
- **In-app methodology:** the app includes an always-available **Methodology** section with the exact structural rules, decision thresholds (populated from the same `THRESHOLDS` constants the engine uses), model and evaluation design, verdict logic, determinism guarantees and limits. Every finding links to its rule row.
- **In-app comparison:** a dated **Similar and current solutions** section (accessed 2026-12-18) names incumbents and 2026 tools with sourced numbers, and links to [`docs/comparison.md`](docs/comparison.md) for the full capability matrix, figure data, decision tree and falsifiers.

1. Open the live app, or run locally:
   ```bash
   npm install
   npm run dev
   ```
2. Click **Load planted-leak demo** → target auto-selects `outcome` → **Run audit**.
3. Click **Load clean-control demo** → **Run audit** — the same thresholds flag nothing.
4. Export the **JSON report** and the **cleaned CSV** (drops selected columns and duplicate rows).

Or drop your own labelled CSV (classification targets with a handful of classes) onto the page or paste it in. Up to 20,000 rows × 200 columns, 10 MB.

## What it checks

| Check | Rule | Severity |
|---|---|---|
| Duplicate rows | byte-identical rows; share of all data rows | high ≥ 10%, medium ≥ 1% |
| Duplicate features | non-target columns with identical values in every row | medium |
| Constant column | one distinct non-missing value | low |
| ID-like column | unique ratio ≥ 98% on distinct rows **and** (identifier-like name, consecutive integer sequence, or fixed-prefix + number pattern) | medium |
| Single-feature shortcut | one feature alone reaches ≥ 90% CV accuracy **and** beats the 95th percentile of 30 seeded label permutations | high |
| Train/test contamination | requires a split column (auto-detected when a column has train/test values, or selected in the UI); counts rows sharing an identical feature vector across splits | high if > 0 |
| Class imbalance | minority class share < 20% of analysed rows | low (note only) |
| Ablation culprit | removing a feature drops CV accuracy by ≥ 10 pp **and** the paired bootstrap 95% CI of the drop is above 0 | high ≥ 15 pp, else medium |

All constants live in [`src/engine/thresholds.ts`](src/engine/thresholds.ts) and are written into every report under `config.thresholds`, so the UI, README and exported evidence quote the same numbers.

## How the evidence loop works

The same methodology is rendered inside the app below the audit results (rule table, thresholds, verdict logic, determinism and limits):

![LeakLens in-app Methodology section](docs/screenshots/methodology.png)

1. **Parse and infer** (`src/engine/csv.ts`): RFC 4180 parser (quoted commas, `""` escapes, embedded newlines, CRLF/LF, BOM); per-column numeric/categorical inference; missing tokens `""`, `NA`, `N/A`, `null`, `NaN`, `none`.
2. **Structural checks** (`src/engine/checks.ts`): duplicate rows, duplicate/constant features, ID-like columns, train/test overlap, class balance.
3. **Model** (`src/engine/tree.ts`): a from-scratch CART classification tree — Gini gain, max depth 6, numeric thresholds at midpoints, one-vs-rest categorical splits over the 20 most frequent categories, deterministic tie-breaks, missing numeric values routed to the larger training child. No ML library.
4. **Evaluation** (`src/engine/cv.ts`): seeded stratified k-fold (default k = 5, seed 42, k reduced if a class has fewer rows), out-of-fold predictions, 95% bootstrap CI (500 resamples), and a paired bootstrap CI for ablation deltas using the *same* resampled rows and the *same* folds.
5. **Single-feature scan**: each feature alone is cross-validated, then compared with 30 seeded label permutations of that feature; this keeps the shortcut flag relative to chance rather than a bare accuracy threshold.
6. **Ablation** (`src/engine/ablation.ts`): every feature (up to 40, ranked by single-feature accuracy when the dataset is wider) is removed in turn and the identical CV is re-run; the report records accuracy without the feature, the drop, and its 95% CI.
7. **Rank and verdict** (`src/engine/audit.ts`): findings are sorted by severity then magnitude, and the verdict is `leak_detected` (any high), `suspicious` (any medium) or `no_strong_signals`.
8. **Export** (`src/engine/clean.ts`, `src/engine/report.ts`): deterministic JSON report; cleaned CSV that preserves the original cells, drops selected columns (never the target), and removes exact duplicates.

### Determinism and privacy

- One seed drives folds, label permutations and bootstrap resampling, each through a named stream (`streamSeed(seed, task)` with FNV-1a + `mulberry32`). There is no `Math.random()` and no clock or timestamp inside the report.
- The production build injects a Content-Security-Policy with `connect-src 'none'` and `default-src 'self'`, so the browser itself blocks network calls. There is no `fetch`, `XMLHttpRequest`, web font, CDN or telemetry in `src/`; the demo datasets are embedded as strings in the bundle.
- The Playwright smoke test fails if the page makes any request outside its own origin.
- Files are read with the browser's `File.text()` and never persisted or transmitted.

## Bundled demo fixtures

Both fixtures are synthetic and generated by [`scripts/generate-fixtures.mjs`](scripts/generate-fixtures.mjs) with fixed seeds (no external data):

- **`clean-control.csv`** — 600 rows, 6 columns (`age`, `bmi`, `cholesterol`, `smoker`, `region`, `outcome`). `outcome` is drawn from a logistic signal over the five ordinary features. No leak columns, no duplicates.
- **`planted-leak.csv`** — 600 base rows plus 36 exact duplicate rows (636 total) and two planted problems: `sample_id` (`S0001`…) and `batch_code = outcome × 10 + noise`, a post-outcome shortcut that nearly encodes the label.

Measured by the acceptance tests (`tests/fixtures.test.ts`, seed 42, 5 folds, identical thresholds for both):

| Metric | planted-leak.csv | clean-control.csv |
|---|---|---|
| Verdict | `leak_detected` | `no_strong_signals` |
| Baseline CV accuracy (95% CI) | 99.5% (98.9–100.0%) | 65.3% (61.7–68.8%) |
| Majority-class baseline | 51.6% | 52.3% |
| Drop when `batch_code` removed | **−28.9 pp** (CI +25.3 to +32.6 pp) → 70.6% | — |
| Largest legitimate feature drop | 0.0 pp (other features unused while the shortcut is present) | `age`: 5.0 pp (CI +0.3 to +9.0 pp), below the 10 pp flag |
| Single-feature shortcut | `batch_code` 99.5% vs 53.5% permutation 95th percentile | none (max 60.8%) |
| Structural findings | `id_like:sample_id` (medium), `duplicate_rows` 36/636 (medium) | none |
| High-severity findings | 2 | 0 |

The key evidence (ablation culprit on `batch_code`, shortcut, ID-like column, duplicate rows) persists at seed 7; the clean control stays clean at seed 7.

![LeakLens clean-control audit](docs/screenshots/clean-control.png)

## Validation

```bash
npm run verify      # tsc --noEmit && vitest run && vite build
npm run test:e2e    # Playwright Chromium smoke test against the built dist/
```

Current state: **42 unit/fixture tests across 5 files pass**, the production build succeeds, and the **Playwright smoke test passes** (drives the real built app: planted demo flagged with the `batch_code` ablation, JSON download parsed and checked, no external requests, clean demo has zero high/medium findings).

What the tests cover:

- `tests/engine/csv.test.ts` — quoting, BOM, CRLF, blank lines, header de-duplication, ragged-row errors, caps, type inference, missing tokens.
- `tests/engine/tree.test.ts` — numeric, categorical and missing routing, conditional depth-2 splits, zero-gain leaves, deterministic tie-breaks.
- `tests/engine/cv.test.ts` — stratified fold balance, determinism, bootstrap CI bounds, paired delta CI.
- `tests/audit.test.ts` — every structural check, continuous-target rejection, numeric 0/1 targets, tiny datasets (CV skipped), quoted/missing cells, cleaned CSV quoting and de-duplication.
- `tests/fixtures.test.ts` — the acceptance gate: planted leak flagged with ablation delta and supporting findings; clean control not flagged at the same thresholds; seed stability; byte-identical reports.
- `e2e/smoke.spec.ts` — real browser: demo → audit → findings → ablation chart → JSON download → clean control → no flags; zero external requests.

## Limits (what LeakLens does not claim)

- **Evidence, not proof.** An ablation or shortcut flag means "investigate this before trusting the score"; a strongly predictive legitimate feature can also have a large drop, which is why every finding includes a concrete "check when this was recorded" fix.
- **Classification targets only.** Continuous targets are rejected with an explicit message.
- **One probe model.** The CART tree is a transparent, deterministic probe, not a state-of-the-art learner; accuracy numbers characterise this probe.
- **Thresholds are fixed and public**, tuned so the planted leak and clean control separate cleanly. On small samples (< 100 rows, or small classes) the report is marked low-confidence, and datasets under 20 rows skip CV/ablation entirely.
- **Caps for speed**: 20,000 rows, 200 columns, 10 MB, at most 40 ablated features (flagged in the report when capped). Very large inputs take longer because the audit runs synchronously in the tab.
- **Exact duplicate rows only**; near-duplicates are not detected.

## Similar and current solutions (accessed 2026-12-18)

Not a head-to-head benchmark: numbers come from each project's docs/repo on the access date or from LeakLens's acceptance test. Capability details, the dated competitor snapshot across incumbents, current specialists and research, the evidence figure/CSV, a decision tree and falsifiers are in [`docs/comparison.md`](docs/comparison.md). Full source URLs are in [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md#references).

| Solution (source, accessed 2026-12-18) | What it does | Key documented numbers | How LeakLens differs |
|---|---|---|---|
| **LeakLens** (this repo, measured by `tests/fixtures.test.ts`, seed 42, k=5) | Browser audit of one labelled CSV: 8 structural/statistical checks + CART CV + leave-one-feature-out ablation | 0 installs, 1 CSV, no user model; 20,000 rows × 200 cols × 10 MB; planted demo **99.5% → 70.6%** after removing `batch_code` (**−28.9 pp**, paired 95% CI +25.3 to +32.6); clean control **65.3%**, 0 high/medium findings; 42 Vitest tests + Playwright e2e; CSP `connect-src 'none'` | — |
| [Cleanlab](https://github.com/cleanlab/cleanlab) ([Datalab issue types](https://docs.cleanlab.ai/stable/cleanlab/datalab/guide/issue_type_description.html)) | Datalab data-centric checks: label issues, near duplicates, outliers, non-IID, class imbalance, underperforming groups, nulls | 11.8k stars, 951 forks; Python 3.10+; Apache-2.0; 8 Datalab issue types listed for classification (7 on by default); label/near-dup checks need `pred_probs`, `features` or `knn_graph` | Cleanlab is a Python library that uses *your* model or features and detects near-duplicates and label errors LeakLens does not; LeakLens needs no install, no model and returns a counterfactual ablation CI + clean control |
| [Deepchecks](https://github.com/deepchecks/deepchecks) ([train/test checks](https://docs.deepchecks.com/stable/tabular/auto_checks/train_test_validation/index.html)) | Tabular/NLP/CV validation checks and suites, including index, date and sample-mix leakage | 4.1k stars, 302 forks; AGPL-3.0; `pip install deepchecks`; docs list 15 data-integrity + 12 train-test validation checks (incl. Index Leakage, Data Duplicates, Train Test Samples Mix) | Deepchecks has broader leakage checks in Python; LeakLens is zero-install, takes a single CSV and adds the ablation proof (`docs/comparison.md` Figure F1) |
| [Great Expectations](https://github.com/great-expectations/great_expectations) ([gallery](https://greatexpectations.io/expectations/)) | General data-quality expectations and validation | 12.0k stars (11,994), 1,898 forks; Apache-2.0; pushed 2026-12-15; Python; no dedicated ML-leakage expectation located in reviewed gallery/docs | GX validates expectations you author; LeakLens runs a built-in leakage audit and counterfactual with no expectation code |
| [TSAuditor](https://github.com/imann128/tsauditor) ([docs](https://tsauditor.readthedocs.io/en/stable/)) | Data-quality scan → fix for time-series tabular data, incl. feature–target leakage | Created 2026-05-22, pushed 2026-11-03; 20 stars; MIT; Python; 5 leakage detectors (LEK001–005), 7 structural, 3 anomaly, 2 validity, 4 panel checks | Current (2026) specialist, but pandas/time-series focused; LeakLens is browser-first, general tabular classification and reports ablation CI |
| [DataCourt](https://github.com/tanjil744/datacourt) | Fixed-checklist agents diagnose leakage, test interventions, repair and verify tabular classification experiments | Created 2026-12-03, 9 commits; Python local GUI; 7 synthetic scenarios, 5 roles, 3 classifiers, 2 clean controls; proxy threshold balanced accuracy ≥ 0.97; needs fitted sklearn model + train/test CSVs, binary numeric; caps 10 MB model, 2 MB/10k rows CSV, 100 features | Closest current work with the same evidence/clean-control philosophy, but needs Python, a fitted model and two splits; LeakLens needs one CSV and no model, supports 2–20 classes with categoricals, runs in the browser |
| [Hash_and_search](https://github.com/yeshwanth95/Hash_and_search) (CVPR 2026 Oral) | Perceptual-hash dedup/leakage detection for large geospatial image datasets | ~250k of 280k training images in AICrowd Mapping Challenge v1 were exact or augmented duplicates; Python, MIT | Image-domain dedup only; LeakLens audits tabular CSVs and adds label-shortcut/ablation evidence |

Research context: Kapoor & Narayanan surveyed **17 fields and 329 papers** affected by leakage and identify **8 types** ([arXiv:2207.07048](https://arxiv.org/abs/2207.07048)); Kaufman et al. formalised leakage detection and avoidance ([ACM TKDD 2012](https://doi.org/10.1145/2382577.2382579)). LeakLens's gap is deployment + evidence workflow (zero-install browser, single CSV, seeded ablation with paired CI, clean control) — **not** that it detects more leakage types than Cleanlab/Deepchecks; it does not (exact duplicates only, classification-only, one probe model).

## Rubric-to-evidence map

| Criterion (weight) | What ships |
|---|---|
| Innovation & Creativity (25%) | Counterfactual ablation proof in the browser; clean-control validation; dated comparison against 7 incumbents/current tools (Cleanlab, Deepchecks, GX, TSAuditor, DataCourt, AutoMLQuantILDetect, Hash_and_search) in `docs/comparison.md` |
| Technical Implementation (25%) | From-scratch CSV parser, CART tree, stratified seeded CV, paired bootstrap CIs, permutation null, deterministic hashing/ordering, 42 tests + browser e2e |
| Real-World Impact (20%) | Catches "too good to be true" accuracy in student and science-fair ML before publication; plain-English fixes; cleaned CSV export |
| Functionality & Execution (20%) | One-screen static app, offline after load, CSP `connect-src 'none'`, JSON + cleaned CSV exports, tested in a real browser, deployed on GitHub Pages |
| Presentation & Documentation (10%) | This README, screenshots, 2–5 minute video, method and limits spelled out |

## Project layout

```
src/engine/   pure TypeScript audit engine (no DOM, no network)
  csv.ts        parser, type inference, limits
  tree.ts       from-scratch CART classifier
  cv.ts         stratified k-fold, bootstrap CIs
  checks.ts     structural checks, single-feature permutation scan
  ablation.ts   leave-one-feature-out with paired CI
  audit.ts      orchestration, ranking, verdict
  clean.ts      cleaned CSV export
  report.ts     deterministic JSON serialization
  thresholds.ts all constants (copied into every report)
  rng.ts        mulberry32 + stream seeds
src/ui/       React components (picker, mapping, verdict, findings, chart, exports, comparison)
docs/         comparison.md + figures/ (comparison matrix and LeakLens evidence CSVs/SVGs)
src/demoData.ts  generated demo CSV strings
scripts/      fixture generator and screenshot capture
tests/        Vitest suites and small hand-built fixtures
e2e/          Playwright smoke test
```

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm run test`, `npm run test:e2e`, `npm run verify`, `npm run generate:fixtures`, `node scripts/generate-comparison-figures.mjs`, `node scripts/capture-screenshots.mjs`, `node scripts/verify-live.mjs` (post-deploy browser check against the live URL).

## Acknowledgments

See [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md). No Gatehouse or prior-project code was used; all code in this repository was written for this submission.

## License

MIT — see [LICENSE](LICENSE).
