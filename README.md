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

## Why it is different

Existing tools cover adjacent ground but require Python, a model or a pipeline: [Cleanlab](https://github.com/cleanlab/cleanlab) detects label issues and near duplicates, [Deepchecks](https://docs.deepchecks.com/stable/tabular/auto_checks/train_test_validation/plot_index_leakage.html) has train/test validation checks including index leakage, and [Great Expectations](https://greatexpectations.io/) does data-quality expectations. LeakLens is the zero-install browser lab whose central artifact is a **counterfactual ablation proof** ("with this column 99.5%, without it 70.6%") plus a clean control that shows the thresholds are not crying wolf.

## Rubric-to-evidence map

| Criterion (weight) | What ships |
|---|---|
| Innovation & Creativity (25%) | Counterfactual ablation proof in the browser; clean-control validation; explicit gap vs Cleanlab/Deepchecks/Great Expectations |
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
src/ui/       React components (picker, mapping, verdict, findings, chart, exports)
src/demoData.ts  generated demo CSV strings
scripts/      fixture generator and screenshot capture
tests/        Vitest suites and small hand-built fixtures
e2e/          Playwright smoke test
```

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm run test`, `npm run test:e2e`, `npm run verify`, `npm run generate:fixtures`, `node scripts/capture-screenshots.mjs`, `node scripts/verify-live.mjs` (post-deploy browser check against the live URL).

## Acknowledgments

See [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md). No Gatehouse or prior-project code was used; all code in this repository was written for this submission.

## License

MIT — see [LICENSE](LICENSE).
