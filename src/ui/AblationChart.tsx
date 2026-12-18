import { compareStrings } from "../engine/stats";
import type { AblationResult } from "../engine/types";

interface AblationChartProps {
  ablations: AblationResult[];
  baselineAccuracy: number | null;
}

const WIDTH = 760;
const LABEL_W = 150;
const VALUE_COL_W = 100;
const RIGHT_PAD = 16 + VALUE_COL_W;
const TOP_PAD = 30;
const ROW_H = 30;
const CHART_W = WIDTH - LABEL_W - RIGHT_PAD;
const HEIGHT_PAD = 26;

function pp(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${(value * 100).toFixed(1)} pp`;
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function AblationChart({ ablations, baselineAccuracy }: AblationChartProps) {
  if (ablations.length === 0 || baselineAccuracy === null) {
    return (
      <section className="card" data-testid="ablation-empty">
        <h2>Ablation evidence</h2>
        <p className="empty-state">
          Leave-one-feature-out ablation runs when cross-validation is available (at least 20
          analysed rows and 2 rows in every class).
        </p>
      </section>
    );
  }

  const sorted = ablations
    .slice()
    .sort((a, b) => b.delta - a.delta || compareStrings(a.feature, b.feature));

  let lo = 0;
  let hi = 0;
  for (const a of sorted) {
    lo = Math.min(lo, a.deltaLow, a.delta);
    hi = Math.max(hi, a.deltaHigh, a.delta);
  }
  if (hi === lo) hi = lo + 0.1;
  const pad = (hi - lo) * 0.08;
  const domainLo = lo - pad;
  const domainHi = hi + pad;
  const x = (value: number) => LABEL_W + ((value - domainLo) / (domainHi - domainLo)) * CHART_W;
  const height = TOP_PAD + sorted.length * ROW_H + HEIGHT_PAD;
  const zeroX = x(0);

  return (
    <section className="card" data-testid="ablation-chart">
      <h2>Ablation evidence</h2>
      <p className="section-intro">
        Each bar re-runs the exact same seeded cross-validation without one feature. Accuracy drop
        is measured in percentage points (pp) against the full-feature baseline of{" "}
        <strong>{pct(baselineAccuracy)}</strong>; whiskers are paired bootstrap 95% CIs. Flag rule:
        drop ≥ 10 pp with CI above 0.
      </p>

      <figure className="chart-figure">
        <svg
          className="ablation-svg"
          viewBox={`0 0 ${WIDTH} ${height}`}
          role="img"
          aria-label="Leave-one-feature-out accuracy drop with confidence intervals"
        >
          <line
            x1={zeroX}
            y1={TOP_PAD - 8}
            x2={zeroX}
            y2={height - HEIGHT_PAD + 6}
            className="axis-line"
          />
          {sorted.map((row, idx) => {
            const y = TOP_PAD + idx * ROW_H;
            const barX = Math.min(zeroX, x(row.delta));
            const barW = Math.max(1.5, Math.abs(x(row.delta) - zeroX));
            const colorClass = row.flagged
              ? row.severity === "high"
                ? "bar-high"
                : "bar-medium"
              : "bar-muted";
            const label = row.feature.length > 18 ? `${row.feature.slice(0, 17)}…` : row.feature;
            return (
              <g key={row.feature}>
                <title>
                  {row.feature}: accuracy without {pct(row.accuracyWithout)} ({pp(row.delta)}, 95% CI{" "}
                  {pp(row.deltaLow)} to {pp(row.deltaHigh)})
                </title>
                <text x={8} y={y} className="bar-label" dominantBaseline="middle">
                  {label}
                </text>
                <rect x={barX} y={y - 9} width={barW} height={18} rx={4} className={colorClass} />
                <line
                  x1={x(row.deltaLow)}
                  y1={y}
                  x2={x(row.deltaHigh)}
                  y2={y}
                  className="ci-whisker"
                />
                <circle cx={x(row.deltaLow)} cy={y} r={2.5} className="ci-cap" />
                <circle cx={x(row.deltaHigh)} cy={y} r={2.5} className="ci-cap" />
                <text
                  x={WIDTH - 8}
                  y={y}
                  className="bar-value"
                  textAnchor="end"
                  dominantBaseline="middle"
                >
                  {pp(row.delta)}
                </text>
              </g>
            );
          })}
        </svg>
        <figcaption>
          Bars are analyst-computed measurements from this dataset (seeded cross-validation);
          confidence intervals come from a paired bootstrap over out-of-fold predictions.
        </figcaption>
      </figure>

      <details className="table-details">
        <summary>Ablation table (accessible alternative)</summary>
        <table className="data-table" data-testid="ablation-table">
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">Accuracy without</th>
              <th scope="col">Drop</th>
              <th scope="col">95% CI</th>
              <th scope="col">Flagged</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr key={row.feature}>
                <td>
                  <code>{row.feature}</code>
                </td>
                <td>{pct(row.accuracyWithout)}</td>
                <td>{pp(row.delta)}</td>
                <td>
                  {pp(row.deltaLow)} to {pp(row.deltaHigh)}
                </td>
                <td>{row.flagged ? `yes (${row.severity})` : "no"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
