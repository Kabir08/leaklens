import { runAblations } from "./ablation";
import {
  computeY,
  detectSplitColumn,
  runStructuralChecks,
  singleFeatureScan,
} from "./checks";
import { runCv } from "./cv";
import { compareStrings, round } from "./stats";
import { ENGINE_VERSION, THRESHOLDS, thresholdsRecord } from "./thresholds";
import { buildFeatureColumn, type FeatureColumn } from "./tree";
import type {
  AblationResult,
  AuditConfig,
  AuditReport,
  ColumnInfo,
  Dataset,
  Finding,
  Severity,
  SingleFeatureResult,
  Verdict,
} from "./types";

export class AuditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditError";
  }
}

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2, info: 3 };

function numericEvidence(finding: Finding, key: string): number {
  const value = finding.evidence[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function magnitude(finding: Finding): number {
  switch (finding.check) {
    case "ablation_culprit":
      return numericEvidence(finding, "delta");
    case "single_feature_shortcut":
      return numericEvidence(finding, "singleFeatureAccuracy");
    case "duplicate_rows":
      return numericEvidence(finding, "duplicateFraction");
    case "train_test_contamination":
      return numericEvidence(finding, "overlapRows");
    case "duplicate_features":
      return numericEvidence(finding, "duplicateColumns");
    case "id_like":
      return numericEvidence(finding, "uniqueRatio");
    case "constant_column":
      return numericEvidence(finding, "distinct");
    case "class_imbalance":
      return 1 - numericEvidence(finding, "minorityShare");
    default:
      return 0;
  }
}

function sortFindings(findings: Finding[]): Finding[] {
  return findings.slice().sort((a, b) => {
    const sev = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (sev !== 0) return sev;
    const mag = magnitude(b) - magnitude(a);
    if (mag !== 0) return mag;
    return compareStrings(a.id, b.id);
  });
}

function resolveSplitColumn(
  dataset: Dataset,
  target: ColumnInfo,
  requested: string | null | undefined,
): ColumnInfo | null {
  if (requested === undefined) {
    const detected = detectSplitColumn(dataset, target.name);
    return detected ? (dataset.columns.find((c) => c.name === detected) ?? null) : null;
  }
  if (requested === null || requested === "") return null;
  const col = dataset.columns.find((c) => c.name === requested);
  if (!col) throw new AuditError(`Split column "${requested}" was not found.`);
  if (col.name === target.name) {
    throw new AuditError("The split column cannot also be the target column.");
  }
  return col;
}

function normalizeConfig(config: AuditConfig): { seed: number; folds: number } {
  let seed: number = THRESHOLDS.seedDefault;
  if (typeof config.seed === "number" && Number.isFinite(config.seed)) {
    seed = Math.trunc(config.seed) >>> 0;
  }
  let folds: number = THRESHOLDS.foldsDefault;
  if (typeof config.folds === "number" && Number.isFinite(config.folds)) {
    folds = Math.min(20, Math.max(2, Math.trunc(config.folds)));
  }
  return { seed, folds };
}

export function audit(dataset: Dataset, config: AuditConfig): AuditReport {
  const target = dataset.columns.find((c) => c.name === config.target);
  if (!target) {
    throw new AuditError(`Target column "${config.target}" was not found.`);
  }
  if (dataset.rows.length === 0) {
    throw new AuditError("Dataset has no data rows.");
  }

  const { rowIndices, y } = computeY(dataset, target);
  if (y.length === 0) {
    throw new AuditError(`Target column "${target.name}" has no values.`);
  }
  const classCounts: Record<string, number> = {};
  for (const label of y) classCounts[label] = (classCounts[label] ?? 0) + 1;
  const classes = Object.keys(classCounts).sort(compareStrings);

  if (
    target.type === "numeric" &&
    target.distinct > 5 &&
    target.distinct / y.length > THRESHOLDS.maxTargetDistinctRatio
  ) {
    throw new AuditError(
      `Target "${target.name}" looks continuous (${target.distinct} distinct numeric values across ${y.length} rows). LeakLens audits classification targets only.`,
    );
  }
  if (classes.length < 2) {
    throw new AuditError(
      `Target column "${target.name}" has fewer than 2 classes; nothing to classify.`,
    );
  }
  if (classes.length > THRESHOLDS.maxTargetDistinct) {
    throw new AuditError(
      `Target column "${target.name}" has ${classes.length} classes; the audit limit is ${THRESHOLDS.maxTargetDistinct}.`,
    );
  }

  const splitColumn = resolveSplitColumn(dataset, target, config.splitColumn);
  const { seed, folds: requestedFolds } = normalizeConfig(config);

  const excluded = new Set<number>([target.index]);
  if (splitColumn) excluded.add(splitColumn.index);
  const features: FeatureColumn[] = [];
  for (const col of dataset.columns) {
    if (excluded.has(col.index)) continue;
    const rawValues = rowIndices.map((r) => dataset.rows[r][col.index]);
    features.push(buildFeatureColumn(col.name, col.type, rawValues));
  }
  if (features.length === 0) {
    throw new AuditError("No feature columns remain after removing the target and split columns.");
  }

  let minClassCount = Infinity;
  let majorityClass = classes[0];
  let majorityCount = -1;
  for (const cls of classes) {
    const count = classCounts[cls];
    if (count < minClassCount) minClassCount = count;
    if (count > majorityCount) {
      majorityCount = count;
      majorityClass = cls;
    }
  }
  const majorityAccuracy = majorityCount / y.length;

  const cvViable = y.length >= THRESHOLDS.minRowsForCv && minClassCount >= 2;
  let k = requestedFolds;
  let cvSkipped: string | null = null;
  if (cvViable) {
    k = Math.max(2, Math.min(requestedFolds, minClassCount));
  } else {
    cvSkipped = `Need at least ${THRESHOLDS.minRowsForCv} analysed rows and 2 rows in every class (found ${y.length} rows, smallest class ${minClassCount === Infinity ? 0 : minClassCount}). Structural checks ran; cross-validation and ablation were skipped.`;
  }

  const findings: Finding[] = runStructuralChecks({
    dataset,
    target,
    splitColumn,
    y,
    rowIndices,
  });

  let baselineAccuracy: number | null = null;
  let baselineLow: number | null = null;
  let baselineHigh: number | null = null;
  let foldAccuracies: number[] = [];
  let ablations: AblationResult[] = [];
  let singleFeature: SingleFeatureResult[] = [];
  let ablationCapped = false;

  if (cvViable) {
    const baseline = runCv(features, y, { k, seed });
    baselineAccuracy = round(baseline.accuracy, 4);
    baselineLow = round(baseline.ci[0], 4);
    baselineHigh = round(baseline.ci[1], 4);
    foldAccuracies = baseline.foldAccuracies.map((a) => round(a, 4));

    const scan = singleFeatureScan(features, y, { k, seed });
    singleFeature = scan.results;
    findings.push(...scan.findings);

    const ablationResult = runAblations({
      features,
      y,
      k,
      seed,
      baselineCorrect: baseline.correct,
      baselineAccuracy: baseline.accuracy,
      singleFeature: scan.results,
    });
    ablations = ablationResult.ablations;
    ablationCapped = ablationResult.capped;

    const withPct = (baseline.accuracy * 100).toFixed(1);
    for (const ab of ablations) {
      if (!ab.flagged || !ab.severity) continue;
      const deltaPp = (ab.delta * 100).toFixed(1);
      const withoutPct = (ab.accuracyWithout * 100).toFixed(1);
      findings.push({
        id: `ablation_culprit:${ab.feature}`,
        check: "ablation_culprit",
        severity: ab.severity,
        columns: [ab.feature],
        title: `Dropping "${ab.feature}" costs ${deltaPp} accuracy points`,
        evidence: {
          accuracyWith: baselineAccuracy,
          accuracyWithout: ab.accuracyWithout,
          delta: ab.delta,
          deltaLow: ab.deltaLow,
          deltaHigh: ab.deltaHigh,
        },
        message: `With every feature, seeded ${k}-fold cross-validation reaches ${withPct}% accuracy. Removing "${ab.feature}" lowers it to ${withoutPct}% — a drop of ${deltaPp} points (paired bootstrap 95% CI ${(ab.deltaLow * 100).toFixed(1)} to ${(ab.deltaHigh * 100).toFixed(1)} points). The model leans on this column for its score, which is the signature of a shortcut or leaked label.`,
        fix: `Check whether "${ab.feature}" would be known before the outcome is recorded. If it is a post-outcome field or derived from the target, drop it from training and re-run the audit; the cleaned CSV export can remove it.`,
        dropColumns: [ab.feature],
      });
    }
  }

  const ranked = sortFindings(findings);
  const verdict: Verdict = ranked.some((f) => f.severity === "high")
    ? "leak_detected"
    : ranked.some((f) => f.severity === "medium")
      ? "suspicious"
      : "no_strong_signals";

  const lowConfidence =
    !cvViable || y.length < THRESHOLDS.lowConfidenceRows || minClassCount < THRESHOLDS.foldsDefault;

  return {
    tool: "LeakLens",
    engineVersion: ENGINE_VERSION,
    dataset: {
      name: dataset.name,
      rows: dataset.rows.length,
      analyzedRows: y.length,
      columns: dataset.header.length,
      target: target.name,
      splitColumn: splitColumn ? splitColumn.name : null,
      task: "classification",
    },
    config: {
      seed,
      folds: cvViable ? k : requestedFolds,
      thresholds: thresholdsRecord(),
    },
    summary: {
      verdict,
      baselineAccuracy,
      baselineLow,
      baselineHigh,
      majorityClass,
      majorityAccuracy: round(majorityAccuracy, 4),
      classes,
      classCounts,
      foldAccuracies,
      cvSkipped,
      lowConfidence,
      ablationCapped,
      ablationFeatureCount: ablations.length,
      featureCount: features.length,
    },
    findings: ranked,
    ablations,
    singleFeature,
  };
}
