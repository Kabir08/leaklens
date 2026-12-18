export type ColumnType = "numeric" | "categorical";

export interface ColumnInfo {
  index: number;
  name: string;
  type: ColumnType;
  missing: number;
  distinct: number;
}

export interface Dataset {
  name: string;
  header: string[];
  rows: string[][];
  columns: ColumnInfo[];
}

export type Severity = "high" | "medium" | "low" | "info";

export type CheckId =
  | "duplicate_rows"
  | "duplicate_features"
  | "constant_column"
  | "id_like"
  | "single_feature_shortcut"
  | "train_test_contamination"
  | "class_imbalance"
  | "ablation_culprit";

export interface Finding {
  id: string;
  check: CheckId;
  severity: Severity;
  columns: string[];
  title: string;
  evidence: Record<string, number | string>;
  message: string;
  fix: string;
  dropColumns: string[];
}

export interface AblationResult {
  feature: string;
  accuracyWithout: number;
  delta: number;
  deltaLow: number;
  deltaHigh: number;
  flagged: boolean;
  severity: Severity | null;
}

export interface SingleFeatureResult {
  feature: string;
  accuracy: number;
  permutation95: number;
  shortcut: boolean;
}

export interface AuditConfig {
  target: string;
  splitColumn?: string | null;
  seed: number;
  folds: number;
}

export type Verdict = "leak_detected" | "suspicious" | "no_strong_signals";

export interface AuditReport {
  tool: "LeakLens";
  engineVersion: string;
  dataset: {
    name: string;
    rows: number;
    analyzedRows: number;
    columns: number;
    target: string;
    splitColumn: string | null;
    task: "classification";
  };
  config: {
    seed: number;
    folds: number;
    thresholds: Record<string, number>;
  };
  summary: {
    verdict: Verdict;
    baselineAccuracy: number | null;
    baselineLow: number | null;
    baselineHigh: number | null;
    majorityClass: string | null;
    majorityAccuracy: number | null;
    classes: string[];
    classCounts: Record<string, number>;
    foldAccuracies: number[];
    cvSkipped: string | null;
    lowConfidence: boolean;
    ablationCapped: boolean;
    ablationFeatureCount: number;
    featureCount: number;
  };
  findings: Finding[];
  ablations: AblationResult[];
  singleFeature: SingleFeatureResult[];
}
