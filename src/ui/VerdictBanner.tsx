import type { AuditReport } from "../engine/types";

interface VerdictBannerProps {
  report: AuditReport;
}

export function VerdictBanner({ report }: VerdictBannerProps) {
  const high = report.findings.filter((f) => f.severity === "high").length;
  const medium = report.findings.filter((f) => f.severity === "medium").length;
  const { verdict, lowConfidence, cvSkipped } = report.summary;

  let heading = "No strong leakage signals at the current thresholds";
  let detail = "No structural or ablation evidence crossed the flag thresholds. That is a useful control, not a guarantee of a clean dataset.";
  if (verdict === "leak_detected") {
    heading = "Leak detected";
    detail = `${high} high-severity ${high === 1 ? "finding points" : "findings point"} to leakage or a shortcut; ${medium} medium-severity ${medium === 1 ? "finding needs" : "findings need"} a look.`;
  } else if (verdict === "suspicious") {
    heading = "Suspicious signals";
    detail = `${medium} medium-severity ${medium === 1 ? "finding needs" : "findings need"} a look; nothing crossed the high-severity bar.`;
  }

  return (
    <section
      className={`verdict verdict-${verdict}`}
      data-testid="verdict"
      data-verdict={verdict}
      aria-live="polite"
    >
      <div className="verdict-main">
        <p className="verdict-heading">{heading}</p>
        <p className="verdict-detail">{detail}</p>
      </div>
      {lowConfidence && (
        <p className="verdict-note">
          Small sample or skipped CV: treat these results as low confidence.
          {cvSkipped ? ` ${cvSkipped}` : ""}
        </p>
      )}
    </section>
  );
}
