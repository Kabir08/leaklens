import { runCv } from "./cv";
import { compareStrings, percentile, round } from "./stats";
import { mulberry32, shuffleInPlace, streamSeed } from "./rng";
import { THRESHOLDS } from "./thresholds";
import type { FeatureColumn } from "./tree";
import type { ColumnInfo, Dataset, Finding, SingleFeatureResult } from "./types";

export interface StructuralContext {
  dataset: Dataset;
  target: ColumnInfo;
  splitColumn: ColumnInfo | null;
  y: string[];
  rowIndices: number[];
}

const SPLIT_VALUE_RE = /^(train|training|test|testing|valid|validation|val|holdout|dev)$/i;
const ID_NAME_RE = /(^|_)(id|uuid|guid|index|idx|row|key|code)($|_)/i;

export function detectSplitColumn(dataset: Dataset, target: string): string | null {
  for (const col of dataset.columns) {
    if (col.name === target) continue;
    const values = new Set<string>();
    for (const row of dataset.rows) {
      const cell = row[col.index].trim();
      if (cell !== "" && !/^(na|n\/a|null|nan|none)$/i.test(cell)) values.add(cell);
    }
    if (values.size !== 2) continue;
    const lowered = Array.from(values).map((v) => v.toLowerCase());
    const hasTrain = lowered.some((v) => /^(train|training)$/.test(v));
    const hasTest = lowered.some((v) => /^(test|testing|valid|validation|val|holdout|dev)$/.test(v));
    if (hasTrain && hasTest) return col.name;
    const matches = lowered.filter((v) => SPLIT_VALUE_RE.test(v));
    if (matches.length === 2) return col.name;
  }
  return null;
}

export function computeY(
  dataset: Dataset,
  target: ColumnInfo,
): { rowIndices: number[]; y: string[]; missingRows: number } {
  const rowIndices: number[] = [];
  const y: string[] = [];
  let missingRows = 0;
  for (let r = 0; r < dataset.rows.length; r++) {
    const cell = dataset.rows[r][target.index];
    const trimmed = cell.trim();
    if (trimmed === "" || /^(na|n\/a|null|nan|none)$/i.test(trimmed)) {
      missingRows++;
      continue;
    }
    rowIndices.push(r);
    y.push(trimmed);
  }
  return { rowIndices, y, missingRows };
}

function checkDuplicateRows(dataset: Dataset): Finding[] {
  const seen = new Map<string, number>();
  let duplicates = 0;
  let firstDuplicateRow = -1;
  for (let r = 0; r < dataset.rows.length; r++) {
    const key = dataset.rows[r].join("\u0000");
    if (seen.has(key)) {
      duplicates++;
      if (firstDuplicateRow === -1) firstDuplicateRow = r + 1;
    } else {
      seen.set(key, r);
    }
  }
  if (duplicates === 0) return [];
  const fraction = duplicates / dataset.rows.length;
  const severity =
    fraction >= THRESHOLDS.duplicateHighFraction
      ? "high"
      : fraction >= THRESHOLDS.duplicateMediumFraction
        ? "medium"
        : "low";
  const pct = (fraction * 100).toFixed(1);
  return [
    {
      id: "duplicate_rows",
      check: "duplicate_rows",
      severity,
      columns: [],
      title: `${duplicates} exact duplicate ${duplicates === 1 ? "row" : "rows"}`,
      evidence: {
        duplicateRows: duplicates,
        dataRows: dataset.rows.length,
        duplicateFraction: round(fraction, 4),
        firstDuplicateRow,
      },
      message: `${duplicates} of ${dataset.rows.length} rows (${pct}%) are byte-identical to an earlier row (first duplicate at data row ${firstDuplicateRow}). Exact duplicates can land on both sides of a train/test split, so a model can memorise a row in training and score it again in testing.`,
      fix: "De-duplicate the rows before splitting. The cleaned CSV export removes exact duplicates and keeps the first occurrence.",
      dropColumns: [],
    },
  ];
}

function checkDuplicateAndConstantColumns(ctx: StructuralContext): Finding[] {
  const findings: Finding[] = [];
  const excluded = new Set<number>([ctx.target.index]);
  if (ctx.splitColumn) excluded.add(ctx.splitColumn.index);
  const nonTarget = ctx.dataset.columns.filter((c) => !excluded.has(c.index));

  for (const col of nonTarget) {
    if (col.distinct <= 1) {
      findings.push({
        id: `constant_column:${col.name}`,
        check: "constant_column",
        severity: "low",
        columns: [col.name],
        title: `Constant column: ${col.name}`,
        evidence: { distinct: col.distinct, missing: col.missing, rows: ctx.dataset.rows.length },
        message: `"${col.name}" has ${col.distinct} distinct value${col.distinct === 1 ? "" : "s"} across ${ctx.dataset.rows.length} rows, so it cannot help a model and may be a leftover placeholder.`,
        fix: `Drop "${col.name}" from the feature set.`,
        dropColumns: [col.name],
      });
    }
  }

  const groups = new Map<string, string[]>();
  for (const col of nonTarget) {
    if (col.distinct <= 1) continue;
    const parts: string[] = [];
    for (const row of ctx.dataset.rows) parts.push(row[col.index].trim());
    const signature = parts.join("\u0000");
    const existing = groups.get(signature);
    if (existing) existing.push(col.name);
    else groups.set(signature, [col.name]);
  }

  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const sorted = group.slice().sort(compareStrings);
    findings.push({
      id: `duplicate_features:${sorted.join("|")}`,
      check: "duplicate_features",
      severity: "medium",
      columns: sorted,
      title: `Duplicate feature columns: ${sorted.join(", ")}`,
      evidence: { columns: sorted.join(", "), duplicateColumns: sorted.length - 1, rows: ctx.dataset.rows.length },
      message: `${sorted.join(" and ")} contain identical values in every row, so the same information is counted more than once. Duplication skews feature-importance rankings and makes leave-one-out ablation look weaker than it is.`,
      fix: `Keep one copy (${sorted[0]}) and drop ${sorted.slice(1).join(", ")}.`,
      dropColumns: sorted.slice(1),
    });
  }
  return findings;
}

function isMonotoneIntegerSequence(values: string[]): boolean {
  const nums: number[] = [];
  for (const v of values) {
    const n = Number(v);
    if (!Number.isInteger(n)) return false;
    nums.push(n);
  }
  if (nums.length < 2) return false;
  nums.sort((a, b) => a - b);
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] !== nums[i - 1] + 1) return false;
  }
  return true;
}

function isPrefixedNumberSequence(values: string[]): boolean {
  let prefix: string | null = null;
  for (const v of values) {
    const m = /^([A-Za-z_-]*)(\d+)$/.exec(v);
    if (!m) return false;
    if (prefix === null) prefix = m[1];
    else if (prefix !== m[1]) return false;
  }
  return prefix !== null;
}

function checkIdLike(ctx: StructuralContext): Finding[] {
  const findings: Finding[] = [];
  const excluded = new Set<number>([ctx.target.index]);
  if (ctx.splitColumn) excluded.add(ctx.splitColumn.index);

  const seenRowKeys = new Set<string>();
  const distinctRows: string[][] = [];
  for (const row of ctx.dataset.rows) {
    const key = row.join("\u0000");
    if (seenRowKeys.has(key)) continue;
    seenRowKeys.add(key);
    distinctRows.push(row);
  }

  for (const col of ctx.dataset.columns) {
    if (excluded.has(col.index)) continue;
    const values: string[] = [];
    for (const row of distinctRows) {
      const cell = row[col.index].trim();
      if (cell !== "" && !/^(na|n\/a|null|nan|none)$/i.test(cell)) values.push(cell);
    }
    const nonMissing = values.length;
    if (nonMissing < THRESHOLDS.idLikeMinRows) continue;
    const unique = new Set(values).size;
    const uniqueRatio = unique / nonMissing;
    if (uniqueRatio < THRESHOLDS.idLikeUniqueRatio) continue;

    let reason: string | null = null;
    if (ID_NAME_RE.test(col.name)) reason = "name_hint";
    else if (isMonotoneIntegerSequence(values)) reason = "integer_sequence";
    else if (isPrefixedNumberSequence(values)) reason = "prefixed_number";
    if (!reason) continue;

    findings.push({
      id: `id_like:${col.name}`,
      check: "id_like",
      severity: "medium",
      columns: [col.name],
      title: `ID-like column: ${col.name}`,
      evidence: {
        uniqueRatio: round(uniqueRatio, 4),
        distinct: unique,
        nonMissing,
        reason,
      },
      message: `"${col.name}" is unique on ${(uniqueRatio * 100).toFixed(1)}% of rows and looks like an identifier (${reason.replace("_", " ")}). Row identifiers carry no repeatable signal, but if the same rows or a copy of the dataset appear in both train and test they act as memorisation keys.`,
      fix: `Exclude "${col.name}" from model features and keep it only as a row key.`,
      dropColumns: [],
    });
  }
  return findings;
}

function checkTrainTestContamination(ctx: StructuralContext): Finding[] {
  if (!ctx.splitColumn) return [];
  const split = ctx.splitColumn;
  const excluded = new Set<number>([split.index, ctx.target.index]);
  const signatureGroups = new Map<string, Map<string, number>>();
  const groupTotals = new Map<string, number>();
  const groups = new Set<string>();

  for (const row of ctx.dataset.rows) {
    const groupLabel = row[split.index].trim();
    if (groupLabel === "") continue;
    groups.add(groupLabel);
    groupTotals.set(groupLabel, (groupTotals.get(groupLabel) ?? 0) + 1);
    const parts: string[] = [];
    for (let c = 0; c < ctx.dataset.header.length; c++) {
      if (excluded.has(c)) continue;
      parts.push(row[c].trim());
    }
    const signature = parts.join("\u0000");
    let byGroup = signatureGroups.get(signature);
    if (!byGroup) {
      byGroup = new Map<string, number>();
      signatureGroups.set(signature, byGroup);
    }
    byGroup.set(groupLabel, (byGroup.get(groupLabel) ?? 0) + 1);
  }

  let overlapSignatures = 0;
  let overlapRows = 0;
  for (const byGroup of signatureGroups.values()) {
    if (byGroup.size < 2) continue;
    overlapSignatures++;
    for (const count of byGroup.values()) overlapRows += count;
  }
  if (overlapRows === 0) return [];

  const groupLabels = Array.from(groups).sort(compareStrings);
  const groupCounts = groupLabels.map((g) => `${g}=${groupTotals.get(g) ?? 0}`).join(", ");
  return [
    {
      id: "train_test_contamination",
      check: "train_test_contamination",
      severity: "high",
      columns: [split.name],
      title: `${overlapRows} row(s) appear in more than one split of ${split.name}`,
      evidence: {
        splitColumn: split.name,
        overlapRows,
        overlapSignatures,
        groups: groupCounts,
      },
      message: `Across "${split.name}" (${groupCounts}), ${overlapRows} rows share an identical feature vector with a row in another split. If the same example is in train and test, the test score measures memorisation rather than generalisation.`,
      fix: "De-duplicate or re-split so that each row (or entire entity group) belongs to exactly one split, then re-run the audit.",
      dropColumns: [],
    },
  ];
}

function checkClassImbalance(ctx: StructuralContext): Finding[] {
  const counts = new Map<string, number>();
  for (const label of ctx.y) counts.set(label, (counts.get(label) ?? 0) + 1);
  const classes = Array.from(counts.keys()).sort(compareStrings);
  if (classes.length < 2) return [];
  let minorityClass = classes[0];
  let minorityCount = counts.get(minorityClass)!;
  for (const cls of classes) {
    const c = counts.get(cls)!;
    if (c < minorityCount) {
      minorityClass = cls;
      minorityCount = c;
    }
  }
  const total = ctx.y.length;
  const share = minorityCount / total;
  if (share >= THRESHOLDS.imbalanceMinorityShare) return [];
  const breakdown = classes.map((c) => `${c}=${counts.get(c)}`).join(", ");
  return [
    {
      id: "class_imbalance",
      check: "class_imbalance",
      severity: "low",
      columns: [ctx.target.name],
      title: `Class imbalance: "${minorityClass}" is ${(share * 100).toFixed(1)}% of rows`,
      evidence: {
        minorityClass,
        minorityShare: round(share, 4),
        classCounts: breakdown,
      },
      message: `"${minorityClass}" makes up only ${(share * 100).toFixed(1)}% of analysed rows (${breakdown}). Accuracy can look high while the minority class is mostly missed, so compare CV accuracy against the majority-class baseline shown above.`,
      fix: "Report per-class metrics or re-balance before trusting accuracy; high accuracy alone is not evidence of a good classifier here.",
      dropColumns: [],
    },
  ];
}

export function runStructuralChecks(ctx: StructuralContext): Finding[] {
  return [
    ...checkDuplicateRows(ctx.dataset),
    ...checkDuplicateAndConstantColumns(ctx),
    ...checkIdLike(ctx),
    ...checkTrainTestContamination(ctx),
    ...checkClassImbalance(ctx),
  ];
}

export interface SingleFeatureScan {
  results: SingleFeatureResult[];
  findings: Finding[];
}

export function singleFeatureScan(
  features: FeatureColumn[],
  y: string[],
  opts: { k: number; seed: number },
): SingleFeatureScan {
  const results: SingleFeatureResult[] = [];
  const findings: Finding[] = [];

  for (const feature of features) {
    const base = runCv([feature], y, { k: opts.k, seed: opts.seed });
    const accuracy = base.accuracy;

    const nullAccs: number[] = [];
    for (let p = 0; p < THRESHOLDS.permutationRuns; p++) {
      const rng = mulberry32(streamSeed(opts.seed, `null:${feature.name}:${p}`));
      const shuffled = y.slice();
      shuffleInPlace(shuffled, rng);
      const perm = runCv([feature], shuffled, { k: opts.k, seed: opts.seed });
      nullAccs.push(perm.accuracy);
    }
    nullAccs.sort((a, b) => a - b);
    const perm95 = percentile(nullAccs, 0.95);
    const shortcut =
      accuracy >= THRESHOLDS.shortcutMinAccuracy && accuracy > perm95;

    results.push({
      feature: feature.name,
      accuracy: round(accuracy, 4),
      permutation95: round(perm95, 4),
      shortcut,
    });

    if (shortcut) {
      findings.push({
        id: `single_feature_shortcut:${feature.name}`,
        check: "single_feature_shortcut",
        severity: "high",
        columns: [feature.name],
        title: `Single feature predicts the target almost perfectly: ${feature.name}`,
        evidence: {
          singleFeatureAccuracy: round(accuracy, 4),
          permutation95: round(perm95, 4),
          threshold: THRESHOLDS.shortcutMinAccuracy,
        },
        message: `In seeded ${opts.k}-fold cross-validation, "${feature.name}" on its own predicts the target with ${(accuracy * 100).toFixed(1)}% accuracy. When labels are shuffled, the same feature reaches only about ${(perm95 * 100).toFixed(1)}% at the 95th percentile. A single column that nearly determines the answer is usually an identifier, a post-outcome field, or a proxy for the label.`,
        fix: `Ask when "${feature.name}" was recorded and whether it would be available before the outcome is known. If it is derived from the target, remove it.`,
        dropColumns: [],
      });
    }
  }

  return { results, findings };
}
