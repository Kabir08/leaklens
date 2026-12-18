import type { AuditReport } from "../engine/types";

interface SummaryCardsProps {
  report: AuditReport;
}

function pct(value: number | null): string {
  if (value === null) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

export function SummaryCards({ report }: SummaryCardsProps) {
  const { summary, config, dataset } = report;
  const hasBaseline = summary.baselineAccuracy !== null;
  const ci =
    hasBaseline && summary.baselineLow !== null && summary.baselineHigh !== null
      ? `${pct(summary.baselineLow)} – ${pct(summary.baselineHigh)}`
      : "skipped";
  const t = config.thresholds;

  return (
    <section className="summary-section" aria-label="Audit summary">
      <div className="summary-grid">
        <div className="stat-card stat-card-highlight">
          <p className="stat-label">Baseline CV accuracy</p>
          <p className="stat-value" data-testid="baseline-accuracy">
            {pct(summary.baselineAccuracy)}
          </p>
          <p className="stat-sub">95% bootstrap CI {ci}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Majority-class baseline</p>
          <p className="stat-value">{pct(summary.majorityAccuracy)}</p>
          <p className="stat-sub">always predict &ldquo;{summary.majorityClass ?? "—"}&rdquo;</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Cross-validation</p>
          <p className="stat-value">
            {hasBaseline ? `${config.folds}-fold` : "skipped"}
          </p>
          <p className="stat-sub">stratified · seed {config.seed}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Data audited</p>
          <p className="stat-value">
            {dataset.analyzedRows} / {dataset.rows}
          </p>
          <p className="stat-sub">
            analysed rows · {dataset.columns} columns · target &ldquo;{dataset.target}&rdquo;
          </p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Features ablated</p>
          <p className="stat-value">
            {summary.ablationFeatureCount} / {summary.featureCount}
          </p>
          <p className="stat-sub">
            leave-one-feature-out{summary.ablationCapped ? " (capped at 40 by single-feature ranking)" : ""}
          </p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Split column</p>
          <p className="stat-value">{dataset.splitColumn ?? "none"}</p>
          <p className="stat-sub">train/test contamination check</p>
        </div>
      </div>
      <p className="threshold-note">
        <strong>Thresholds in force:</strong> ablation flags at ≥ {(t.ablationFlagDelta * 100).toFixed(0)} pp
        accuracy drop with a paired bootstrap 95% CI above 0 (high ≥ {(t.ablationHighDelta * 100).toFixed(0)} pp);
        single-feature shortcut at ≥ {(t.shortcutMinAccuracy * 100).toFixed(0)}% CV accuracy and above the 95th
        percentile of {t.permutationRuns} seeded label permutations; duplicate rows medium ≥{" "}
        {(t.duplicateMediumFraction * 100).toFixed(0)}%, high ≥ {(t.duplicateHighFraction * 100).toFixed(0)}%;
        rows analysed need ≥ {t.minRowsForCv} with ≥ 2 per class for CV.
      </p>
    </section>
  );
}
