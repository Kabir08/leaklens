import type { Finding, Severity } from "../engine/types";

interface FindingsListProps {
  findings: Finding[];
  droppedColumns: string[];
  onToggleDrop: (column: string) => void;
}

const SEVERITY_LABEL: Record<Severity, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};

const EVIDENCE_LABELS: Record<string, string> = {
  duplicateRows: "duplicate rows",
  dataRows: "data rows",
  duplicateFraction: "share of rows",
  firstDuplicateRow: "first duplicate at data row",
  accuracyWith: "CV accuracy with all features",
  accuracyWithout: "CV accuracy without the feature",
  delta: "accuracy drop",
  deltaLow: "95% CI low",
  deltaHigh: "95% CI high",
  singleFeatureAccuracy: "single-feature CV accuracy",
  permutation95: "95th percentile with shuffled labels",
  threshold: "shortcut threshold",
  uniqueRatio: "unique ratio",
  distinct: "distinct values",
  nonMissing: "non-missing rows",
  reason: "identifier pattern",
  splitColumn: "split column",
  overlapRows: "rows appearing in more than one split",
  overlapSignatures: "shared feature vectors",
  groups: "split groups",
  minorityClass: "minority class",
  minorityShare: "minority share of rows",
  classCounts: "class counts",
  columns: "columns",
  duplicateColumns: "duplicate copies",
  rows: "rows",
  missing: "missing cells",
};

const CURRENT_KEYS = new Set([
  "accuracyWith",
  "accuracyWithout",
  "singleFeatureAccuracy",
  "permutation95",
]);

function formatEvidence(key: string, value: number | string): string {
  if (typeof value === "string") return value;
  if (key === "duplicateFraction" || key === "uniqueRatio" || key === "minorityShare") {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (CURRENT_KEYS.has(key) || key === "threshold") {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (key === "delta" || key === "deltaLow" || key === "deltaHigh") {
    const sign = value > 0 ? "+" : "";
    return `${sign}${(value * 100).toFixed(1)} pp`;
  }
  return String(value);
}

export function FindingsList({ findings, droppedColumns, onToggleDrop }: FindingsListProps) {
  if (findings.length === 0) {
    return (
      <section className="card" data-testid="no-findings">
        <h2>Findings</h2>
        <p className="empty-state">
          Nothing crossed the current thresholds — no duplicate rows or features, no ID-like
          columns, no single-feature shortcut, no train/test overlap, and no feature whose removal
          clearly hurts cross-validated accuracy.
        </p>
      </section>
    );
  }

  return (
    <section className="findings-section" aria-label="Findings">
      <h2 className="section-title">Findings ({findings.length})</h2>
      <ul className="findings-list">
        {findings.map((finding) => (
          <li
            key={finding.id}
            className={`finding finding-${finding.severity}`}
            data-testid="finding"
            data-severity={finding.severity}
            data-finding-id={finding.id}
          >
            <div className="finding-head">
              <span className={`badge badge-${finding.severity}`}>
                {SEVERITY_LABEL[finding.severity]}
              </span>
              <h3 className="finding-title">{finding.title}</h3>
            </div>

            {finding.columns.length > 0 && (
              <p className="finding-columns">
                {finding.columns.length === 1 ? "Column" : "Columns"}:{" "}
                {finding.columns.map((col) => (
                  <code key={col}>{col}</code>
                ))}
              </p>
            )}

            <p className="finding-message">{finding.message}</p>

            <dl className="evidence">
              {Object.entries(finding.evidence).map(([key, value]) => (
                <div key={key} className="evidence-row">
                  <dt>{EVIDENCE_LABELS[key] ?? key}</dt>
                  <dd>{formatEvidence(key, value)}</dd>
                </div>
              ))}
            </dl>

            <p className="finding-fix">
              <strong>Fix:</strong> {finding.fix}
            </p>

            <p className="finding-link-row">
              <a className="rule-link" href={`#method-${finding.check}`}>
                How this is determined
              </a>
            </p>

            {finding.dropColumns.length > 0 && (
              <div className="drop-options">
                {finding.dropColumns.map((col) => (
                  <label key={col} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={droppedColumns.includes(col)}
                      onChange={() => onToggleDrop(col)}
                    />
                    Drop <code>{col}</code> in the cleaned CSV
                  </label>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
