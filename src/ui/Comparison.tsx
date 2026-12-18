type Row = {
  name: string;
  url: string;
  what: string;
  numbers: string;
  differs: string;
};

const ROWS: Row[] = [
  {
    name: "LeakLens",
    url: "https://github.com/Kabir08/leaklens",
    what: "Browser audit of one labelled CSV: 8 checks plus CART cross-validation and leave-one-feature-out ablation.",
    numbers:
      "0 installs, 1 CSV, no user model; 20,000 rows × 200 cols × 10 MB; planted demo 99.5% → 70.6% without batch_code (−28.9 pp, 95% CI +25.3 to +32.6); clean control 65.3%, 0 high/medium findings (seed 42, k=5).",
    differs: "This is LeakLens.",
  },
  {
    name: "Cleanlab",
    url: "https://github.com/cleanlab/cleanlab",
    what: "Datalab data-centric checks: label issues, near duplicates, outliers, non-IID, class imbalance, underperforming groups, nulls.",
    numbers:
      "11.8k stars; Python 3.10+; 8 Datalab issue types listed for classification (7 on by default); label/near-duplicate checks need pred_probs, features or knn_graph.",
    differs:
      "Python library built on your model or features; detects near-duplicates and label errors LeakLens does not. LeakLens needs no install and no model, and returns a counterfactual ablation CI plus a clean control.",
  },
  {
    name: "Deepchecks",
    url: "https://github.com/deepchecks/deepchecks",
    what: "Tabular, NLP and CV validation checks and suites, including index, date and sample-mix leakage.",
    numbers:
      "4.1k stars; AGPL-3.0; docs list 15 data-integrity and 12 train-test validation checks, including Index Leakage and Data Duplicates.",
    differs:
      "Broader leakage checks, but a Python/DataFrame pipeline; LeakLens is zero-install, takes a single CSV and adds the ablation proof.",
  },
  {
    name: "Great Expectations",
    url: "https://github.com/great-expectations/great_expectations",
    what: "General data-quality expectations and validation.",
    numbers:
      "12.0k stars (11,994); Apache-2.0; pushed 2026-12-15; Python; no dedicated ML-leakage expectation located in the gallery/docs reviewed.",
    differs:
      "GX validates expectations you author; LeakLens runs a built-in leakage audit and counterfactual with no expectation code.",
  },
  {
    name: "TSAuditor",
    url: "https://github.com/imann128/tsauditor",
    what: "Data-quality scan and fix for time-series tabular data, including feature–target leakage.",
    numbers:
      "Created 2026-05-22, pushed 2026-11-03; 20 stars; MIT; 5 leakage detectors (LEK001–005), 7 structural, 3 anomaly, 2 validity and 4 panel checks.",
    differs:
      "Current 2026 specialist, but pandas/time-series focused; LeakLens is browser-first, general tabular classification and reports ablation CIs.",
  },
  {
    name: "DataCourt",
    url: "https://github.com/tanjil744/datacourt",
    what: "Fixed-checklist agents diagnose leakage, test interventions, repair and verify tabular classification experiments.",
    numbers:
      "Created 2026-12-03; Python local GUI; 7 scenarios, 5 roles, 3 classifiers, 2 clean controls; proxy threshold balanced accuracy ≥ 0.97; needs a fitted sklearn model and train/test CSVs, binary numeric; caps 10 MB model, 2 MB/10k rows CSV, 100 features.",
    differs:
      "Closest current work with the same evidence and clean-control philosophy, but needs Python, a fitted model and two splits; LeakLens needs one CSV and no model, supports 2–20 classes with categoricals, and runs offline in the browser.",
  },
  {
    name: "Hash_and_search",
    url: "https://github.com/yeshwanth95/Hash_and_search",
    what: "Perceptual-hash duplicate and leakage detection for large geospatial image datasets.",
    numbers:
      "CVPR 2026 Oral; 17 stars; MIT; ~250k of 280k training images in AICrowd Mapping Challenge v1 were exact or augmented duplicates.",
    differs: "Image-domain dedup only; LeakLens audits tabular CSVs and adds shortcut and ablation evidence.",
  },
];

const RESEARCH = [
  {
    label: "Kapoor & Narayanan",
    url: "https://arxiv.org/abs/2207.07048",
    text: "17 fields and 329 papers affected by leakage; 8 leakage types.",
  },
  {
    label: "Kaufman et al. (2012)",
    url: "https://doi.org/10.1145/2382577.2382579",
    text: "formulation, detection and avoidance taxonomy (ACM TKDD).",
  },
];

export function Comparison() {
  return (
    <section
      className="card comparison"
      id="comparison"
      data-testid="comparison"
      aria-labelledby="comparison-heading"
    >
      <h2 id="comparison-heading">Similar and current solutions — accessed 2026-12-18</h2>
      <p className="section-intro">
        Not a head-to-head benchmark. Numbers come from each project&apos;s docs or repository on
        2026-12-18, or from LeakLens&apos;s acceptance test (seed 42, k = 5). Stars are dated
        snapshots, not quality scores. Full capability matrix, sources, evidence figure, decision
        tree and falsifiers are in{" "}
        <a
          href="https://github.com/Kabir08/leaklens/blob/main/docs/comparison.md"
          target="_blank"
          rel="noreferrer"
        >
          docs/comparison.md
        </a>
        .
      </p>
      <div className="table-scroll">
        <table className="data-table comparison-table">
          <thead>
            <tr>
              <th scope="col">Solution</th>
              <th scope="col">What it does</th>
              <th scope="col">Key documented numbers</th>
              <th scope="col">How LeakLens differs</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.name}>
                <th scope="row">
                  <a href={row.url} target="_blank" rel="noreferrer">
                    {row.name}
                  </a>
                </th>
                <td>{row.what}</td>
                <td>{row.numbers}</td>
                <td>{row.differs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="section-intro comparison-note">
        Research context:{" "}
        {RESEARCH.map((item, index) => (
          <span key={item.label}>
            {index > 0 ? " ; " : ""}
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.label}
            </a>{" "}
            — {item.text}
          </span>
        ))}
        . The honest gap is deployment plus evidence workflow, not more leakage types: LeakLens is
        exact-duplicate only, classification-only and one probe model.
      </p>
    </section>
  );
}
