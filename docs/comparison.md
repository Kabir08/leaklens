# LeakLens — similar and current solutions (snapshot 2026-12-18)

**Decision question.** Does LeakLens keep a defensible, explainable gap against similar and current ML data-leakage tools on 2026-12-18?

**Answer (analyst recommendation, not a benchmark).** **GO** for the zero-install, single-CSV, browser-based *counterfactual ablation proof* positioning. The reviewed incumbents (C1–C3) require Python plus a model or pipeline; the closest current specialist (C5 DataCourt, Dec 2026) shares the evidence philosophy (clean controls, bootstrap CIs, repair checks) but needs Python, a fitted scikit-learn model and two CSV splits. LeakLens's measured fixture evidence (L1) separates the planted leak from the clean control at the same fixed thresholds.

**Evidence rules.** Every web claim has a source ID and access date **2026-12-18**. GitHub stars/commits are dated snapshots, not quality scores. **Measured:** LeakLens fixture numbers (L1), repository counts, paper counts. **Analyst-scored (not measured):** the capability matrix cells in Figure F1, the "threatens/enables" column and the decision tree. Competitor tools were **not** run head-to-head; no claim says a tool "cannot" do something — "N" means **not documented in the sources reviewed on 2026-12-18**.

## Figure F1 — capability matrix (analyst-scored from C1–C7, L1)

![Capability matrix for LeakLens and reviewed tools](figures/comparison-matrix.svg)

- Figure: [figures/comparison-matrix.svg](figures/comparison-matrix.svg)
- Data: [figures/comparison-matrix.csv](figures/comparison-matrix.csv)
- Access date: 2026-12-18.
- Sources: C1 Cleanlab, C2 Deepchecks, C3 Great Expectations, C4 TSAuditor, C5 DataCourt, C6 AutoMLQuantILDetect, C7 Hash_and_search, L1 LeakLens tests. Full URLs in [References](#references).
- **Measured:** LeakLens column (L1) and repository/paper facts in the snapshot table.
- **Analyst-scored:** Y/P/N/N/A cells, assigned from each project's docs/README on 2026-12-18. Y = documented; P = partial or related; N = not documented in reviewed sources; N/A = domain does not apply.

## Figure F2 — LeakLens measured fixture evidence (measured, L1)

![LeakLens fixture accuracy with and without the leaky column](figures/leaklens-evidence.svg)

- Figure: [figures/leaklens-evidence.svg](figures/leaklens-evidence.svg)
- Data: [figures/leaklens-evidence.csv](figures/leaklens-evidence.csv)
- Access date: 2026-12-18; measured by `tests/fixtures.test.ts` (seed 42, 5-fold stratified CV, synthetic fixtures).
- **Measured:** planted baseline **99.5%** (95% CI 98.9–100.0), majority 51.6%, without `batch_code` **70.6%** — a drop of **28.9 pp** (paired bootstrap 95% CI **+25.3 to +32.6 pp**); 36/636 exact duplicate rows; `sample_id` ID-like; 2 high + 2 medium findings. Clean control at the same thresholds: **65.3%** (95% CI 61.7–68.8), majority 52.3%, max single-feature 60.8%, largest ablation `age` 5.0 pp (CI +0.3 to +9.0), **0 high/medium findings**.
- **Analyst-scored:** none (all values read from the acceptance test).

## Competitor snapshot (accessed 2026-12-18)

### Branch A — incumbents (data-quality / ML validation toolkits)

| ID | Solution | Snapshot (2026-12-18) | What it does | Key numbers (source) | Threatens / enables the decision |
|---|---|---|---|---|---|
| C1 | [Cleanlab](https://github.com/cleanlab/cleanlab) ([Datalab issues](https://docs.cleanlab.ai/stable/cleanlab/datalab/guide/issue_type_description.html)) | 11.8k stars, 951 forks, 1,818 commits; Python 3.10+, Apache-2.0 | Datalab data-centric checks: label issues, near duplicates, outliers, non-IID, class imbalance, underperforming groups, nulls | 8 Datalab issue types listed for classification, 7 on by default; label/near-dup checks need `pred_probs`, `features` or `knn_graph` (C1) | **Threatens:** dominant data-issue brand. **Enables:** validates the problem. **Gap:** Python + model/feature outputs; no in-browser counterfactual ablation with CI documented |
| C2 | [Deepchecks](https://github.com/deepchecks/deepchecks) ([train/test checks](https://docs.deepchecks.com/stable/tabular/auto_checks/train_test_validation/index.html)) | 4.1k stars, 302 forks; AGPL-3.0; `pip install deepchecks` | Tabular/NLP/CV validation checks and suites, including index, date and sample-mix leakage | Docs list 15 data-integrity checks and 12 train-test validation checks, incl. Index Leakage, Data Duplicates, Train Test Samples Mix, Date Train Test Leakage Overlap/Duplicates (C2) | **Threatens:** direct leakage-check coverage. **Enables:** proves leakage checks matter. **Gap:** Python/DataFrame pipeline; ablation-with-CI evidence loop not documented |
| C3 | [Great Expectations](https://github.com/great-expectations/great_expectations) ([gallery](https://greatexpectations.io/expectations/)) | 12.0k stars (11,994), 1,898 forks; Apache-2.0; pushed 2026-12-15; Python | General data-quality expectations and validation | 11,994 stars; no dedicated ML-leakage expectation located in gallery/docs reviewed (C3) | **Threatens:** little for leakage specifically. **Enables:** category anchor. **Gap:** expectations are authored by the user; no built-in model/leakage audit located |

### Branch B — current specialist tools (2025–2026)

| ID | Solution | Snapshot (2026-12-18) | What it does | Key numbers (source) | Threatens / enables the decision |
|---|---|---|---|---|---|
| C4 | [TSAuditor](https://github.com/imann128/tsauditor) ([docs](https://tsauditor.readthedocs.io/en/stable/)) | Created 2026-05-22, pushed 2026-11-03; 20 stars; MIT; Python | Data-quality scan → fix for time-series tabular data (finance/sensors), incl. feature–target leakage | 5 leakage detectors (LEK001–005), 7 structural profilers (PRF001–007), 3 anomaly (ANO001–003), 2 validity (VAL001–002), 4 panel checks (PNL001–004) (C4) | **Threatens:** active 2026 leakage-audit entrant. **Enables:** shows demand. **Gap:** pandas/DataFrame + time-series focus; no browser, no ablation CI |
| C5 | [DataCourt](https://github.com/tanjil744/datacourt) | Created 2026-12-03, 9 commits, 0 stars; Python local GUI | Fixed-checklist agents diagnose leakage, test interventions, apply repairs and verify in tabular classification | 7 synthetic scenarios, 5 roles, 3 classifiers, 2 clean controls; proxy screen balanced accuracy ≥ 0.97; requires fitted sklearn model + train/test CSVs; binary numeric; caps 10 MB model, 2 MB/10k rows per CSV, 100 features (C5) | **Threatens:** closest current work — same evidence/clean-control philosophy. **Gap vs LeakLens:** needs Python, a fitted model and two splits; binary numeric only; no zero-install browser or single-CSV flow. **Enables:** confirms independent validation of the evidence-loop idea |
| C6 | [AutoMLQuantILDetect](https://github.com/SEC4AI-AI4SEC/AutoMLQuantILDetect) | 5 stars; Apache-2.0; 196 commits; paper Information Sciences 2025 ([arXiv:2401.14283](https://arxiv.org/abs/2401.14283)) | AutoML + mutual-information leakage assessment with statistical tests (one-sample t, Fisher exact, paired t, Holm–Bonferroni) | Evaluates side-channel leakage in cryptographic systems; error-code study covers 5 vulnerable + 3 non-vulnerable OpenSSL systems (C6) | **Threatens:** low (different threat model). **Enables:** leakage-quantification prior art. **Gap:** side-channel/AutoML pipeline, not tabular dataset audit |
| C7 | [Hash_and_search](https://github.com/yeshwanth95/Hash_and_search) ([arXiv:2304.02296](https://arxiv.org/abs/2304.02296)) | CVPR 2026 Oral; 17 stars; MIT; Python | Perceptual-hash duplicate/leakage detection and de-duplication for large geospatial image datasets | ~250k of 280k training images in AICrowd Mapping Challenge v1 were exact or augmented duplicates (C7) | **Threatens:** images only. **Enables:** quantifies how severe leakage is. **Gap:** requires image hashing pipeline; no tabular CSV audit |

Adjacent but different domains (not scored): [last-ds-mile](https://github.com/StamKavid/last-ds-mile) (data-science lifecycle guidance for Claude Code with honesty checks), [LeakGauge](https://github.com/yeasen-z/LeakGauge) (LLM system-prompt/RAG leakage).

### Branch R — research foundations

| ID | Source | Key numbers | Why it matters |
|---|---|---|---|
| R1 | Kapoor & Narayanan, *Leakage and the Reproducibility Crisis in ML-based Science* ([arXiv:2207.07048](https://arxiv.org/abs/2207.07048)) | 17 fields, 329 papers affected, 8 types of leakage; all papers claiming complex ML beats logistic regression in civil-war prediction failed to reproduce due to leakage (R1) | Establishes leakage as a field-wide problem, not a student-only issue |
| R2 | Kaufman et al. 2012, *Leakage in Data Mining: Formulation, Detection, and Avoidance* ([doi:10.1145/2382577.2382579](https://doi.org/10.1145/2382577.2382579)) | ACM TKDD 6(4):1–21 | Original formulation/detection/avoidance taxonomy |
| R3 | Northcutt, Jiang & Chuang 2021, *Confident Learning* ([doi/JAIR](https://jair.org/index.php/jair/article/view/12125)) | JAIR 70:1373–1411 | Method behind Cleanlab's label-issue detection (C1) |

## Numeric comparison (operational dimensions; not a detection-accuracy benchmark)

| Dimension | LeakLens (L1) | C1 Cleanlab | C2 Deepchecks | C3 Great Expectations | C4 TSAuditor | C5 DataCourt | C6 AutoMLQuantILDetect | C7 Hash_and_search |
|---|---|---|---|---|---|---|---|---|
| Install | 0 installs (open URL) | `pip`/`uv`/`conda`, Python 3.10+ | `pip install deepchecks` | Python package | Python package | venv + `pip install -e ".[dev]"`, `python -m datacourt gui` | pip from GitHub + AutoML stack | conda env + pip requirements |
| Input | 1 labelled CSV (2–20 classes) | Data + labels + features/probabilities | Train/test Dataset objects (+model for model checks) | Tabular data + authored expectations | DataFrame + target + domain | Fitted sklearn model + train/test CSVs (binary numeric) | Classification dataset (side-channel) | Image folders / hash tables |
| User model required | No (from-scratch CART probe) | Yes (or features for KNN) | Optional | No (data quality only) | No | Yes (fitted model upload) | AutoML internal | No |
| Checks / detectors | 8 checks | 8 Datalab issue types (7 default) | 15 data-integrity + 12 train-test checks | General expectations | 5 leakage + 7 structural + 3 anomaly + 2 validity + 4 panel | 7 scenarios, 5 roles, 3 classifiers | AutoML + MI + stat tests | Perceptual-hash duplicate search |
| Uncertainty / evidence | 5-fold CV, 500-resample bootstrap, 30-perm null, paired ablation CI, clean-control gate | Quality scores 0–1 per issue | Check conditions (pass/fail/warn) | Expectation suites | Report with health score | Bootstrap 95% intervals, 2 clean controls, repair checks | Statistical hypothesis tests with Holm–Bonferroni | Hash collision/Hamming match counts |
| Runtime / caps | Browser, CSP `connect-src 'none'`; 20,000 rows × 200 cols × 10 MB; 40 ablated features | Local Python | Local Python | Local Python | Local Python | Local Python server; 10 MB model, 2 MB/10k rows CSV, 100 features | Local Python | Local Python |
| Project evidence | 42 Vitest tests + Playwright e2e; 2 high findings on planted demo, 0 high/medium on clean control | 11.8k stars | 4.1k stars | 12.0k stars | 20 stars | 0 stars, 9 commits | 5 stars | 17 stars, CVPR 2026 Oral |

**How LeakLens differs, in numbers.** (1) **0 installs vs a Python environment** for every reviewed tool; (2) **1 CSV and 0 user-supplied models** vs C1/C5 needing a model or probabilities and C5 needing two splits plus a fitted sklearn model; (3) **8 checks** plus the counterfactual: removing `batch_code` costs **28.9 pp** (95% CI +25.3 to +32.6) while the clean control stays clean at the same thresholds (**0** high/medium findings, baseline 65.3% vs majority 52.3%); (4) **2–20 classes** vs C5's binary-only upload, with a 20,000 × 200 × 10 MB cap; (5) **enforced offline browser** via CSP `connect-src 'none'` and zero external requests in the Playwright test. This is a deployment and evidence-workflow difference, not a claim that LeakLens detects more classes of leakage than Cleanlab/Deepchecks — it does not (for example, LeakLens is exact-duplicate only; Cleanlab has near-duplicates).

## Decision tree

```mermaid
flowchart TD
  A["Decision: does LeakLens keep a defensible gap? (2026-12-18; Figure F1 + snapshot)"] --> B{"C1-C3 incumbents require Python plus a model or pipeline? (C1-C3)"}
  B -->|"Yes (all 3)"| C{"Do at least 1 of C4-C7 match zero-install browser + single CSV + no user model?"}
  B -->|"No"| P["PIVOT: reframe as an education/UI layer on top of incumbents"]
  C -->|"Yes"| P
  C -->|"No (C5 is closest: Python + model + 2 splits)"| D{"Do at least 2 tools document seeded leave-one-feature-out ablation with paired 95% CI AND a clean-control gate? (F1: ablation_with_ci + clean_control_gate)"}
  D -->|"Yes"| P
  D -->|"No (only LeakLens has both documented; C5 has controls but not LOO delta CI)"| E{"F2/L1: planted delta >= 10 pp with CI > 0 AND clean control has 0 high/medium findings at the same thresholds?"}
  E -->|"No"| K["KILL: drop the 'different' claim; ship as a lightweight front-end"]
  E -->|"Yes: -28.9 pp, CI +25.3 to +32.6; clean 0 high/medium"| G["GO: keep zero-install browser ablation-proof positioning"]
```

## What would change this decision (falsifiers)

| Observation | Effect on decision | Evidence gate / threshold |
|---|---|---|
| A current tool (C4–C7) ships a zero-install browser workflow with 1 CSV, no user model, seeded LOO ablation CI and a clean-control gate | **PIVOT** to classroom/teacher mode or integrate | ≥1 tool with all six documented in one workflow |
| LeakLens clean control gets any high/medium finding at the same thresholds, or the `batch_code` ablation CI includes 0 at seed 7 | **KILL** the "evidence, not just flags" claim | `tests/fixtures.test.ts` fails or seed-stability test fails |
| A head-to-head run on identical fixtures shows a competitor finds the same leak with comparable setup effort and uncertainty reporting | Reframe from "different" to "simpler packaging" | Reproducible benchmark on L1 fixtures |
| Cleanlab Studio or another hosted product ships equivalent no-code browser ablation with CI | Weaken differentiation; re-date the snapshot | Verified product docs; hosted products were out of scope on 2026-12-18 |
| Any C1–C7 repository/docs change materially (new checks, new release, changed caps) | Refresh snapshot and matrix | Re-review if older than 90 days or on release notes |

## Limits (what this comparison does not claim)

- Not a head-to-head benchmark: no competitor tool was installed or run; capability cells are analyst-scored from reviewed docs/READMEs, and Y/P/N/N/A is a reading of those sources, not a test result.
- Stars and commit counts are snapshot metrics and do not measure detection quality.
- Hosted/paid editions (for example Cleanlab Studio, Deepchecks managed CI/monitoring) were not reviewed; the comparison is of open-source libraries and the tools named above.
- LeakLens is exact-duplicate only, classification targets only (2–20 classes), one probe model (depth-6 CART), fixed thresholds, 40-feature ablation cap; near-duplicates, regression targets and entity-group leakage are not supported. These are real gaps vs C1/C2/C5, not hidden.

## References

All sources below were accessed **2026-12-18**.

- **C1** — Cleanlab repository: <https://github.com/cleanlab/cleanlab> ; Datalab issue types: <https://docs.cleanlab.ai/stable/cleanlab/datalab/guide/issue_type_description.html>
- **C2** — Deepchecks repository: <https://github.com/deepchecks/deepchecks> ; Train-test validation checks index: <https://docs.deepchecks.com/stable/tabular/auto_checks/train_test_validation/index.html> ; Index leakage page: <https://docs.deepchecks.com/stable/tabular/auto_checks/train_test_validation/plot_index_leakage.html>
- **C3** — Great Expectations repository: <https://github.com/great-expectations/great_expectations> (redirects to <https://github.com/fivetran/great_expectations>) ; Expectation gallery: <https://greatexpectations.io/expectations/>
- **C4** — TSAuditor repository: <https://github.com/imann128/tsauditor> ; docs: <https://tsauditor.readthedocs.io/en/stable/>
- **C5** — DataCourt repository: <https://github.com/tanjil744/datacourt>
- **C6** — AutoMLQuantILDetect repository: <https://github.com/SEC4AI-AI4SEC/AutoMLQuantILDetect> ; paper: <https://arxiv.org/abs/2401.14283> ; Information Sciences 2025: <https://doi.org/10.1016/j.ins.2025.122419>
- **C7** — Hash_and_search repository: <https://github.com/yeshwanth95/Hash_and_search> ; paper: <https://arxiv.org/abs/2304.02296>
- **R1** — Kapoor & Narayanan, *Leakage and the Reproducibility Crisis in ML-based Science*: <https://arxiv.org/abs/2207.07048>
- **R2** — Kaufman, Rosset, Perlich & Stitelman (2012), *Leakage in Data Mining: Formulation, Detection, and Avoidance*, ACM TKDD 6(4):1–21: <https://doi.org/10.1145/2382577.2382579>
- **R3** — Northcutt, Jiang & Chuang (2021), *Confident Learning: Estimating Uncertainty in Dataset Labels*, JAIR 70:1373–1411: <https://jair.org/index.php/jair/article/view/12125> ; arXiv: <https://arxiv.org/abs/1911.00068>
- **L1** — LeakLens acceptance test and measured fixture output: `tests/fixtures.test.ts` (seed 42, 5 folds), data in [figures/leaklens-evidence.csv](figures/leaklens-evidence.csv)
