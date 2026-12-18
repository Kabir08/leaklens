import { compareStrings } from "./stats";
import { THRESHOLDS } from "./thresholds";
import type { ColumnType } from "./types";
import { isMissingCell, parseNumericCell } from "./csv";

export const MISSING_CATEGORY = "\u2205";

export interface FeatureColumn {
  name: string;
  type: ColumnType;
  numeric?: Float64Array;
  categorical?: string[];
}

export interface TreeOptions {
  maxDepth: number;
  minLeaf: number;
  maxCategorySplits: number;
}

export const DEFAULT_TREE_OPTIONS: TreeOptions = {
  maxDepth: THRESHOLDS.maxTreeDepth,
  minLeaf: THRESHOLDS.minLeaf,
  maxCategorySplits: THRESHOLDS.maxCategorySplits,
};

export type TreeNode =
  | { kind: "leaf"; label: string }
  | {
      kind: "split";
      featureIndex: number;
      type: "numeric";
      threshold: number;
      missingSide: "left" | "right";
      left: TreeNode;
      right: TreeNode;
    }
  | {
      kind: "split";
      featureIndex: number;
      type: "categorical";
      category: string;
      left: TreeNode;
      right: TreeNode;
    };

export function buildFeatureColumn(
  name: string,
  type: ColumnType,
  rawValues: string[],
): FeatureColumn {
  if (type === "numeric") {
    const numeric = new Float64Array(rawValues.length);
    for (let i = 0; i < rawValues.length; i++) {
      numeric[i] = parseNumericCell(rawValues[i]);
    }
    return { name, type, numeric };
  }
  const categorical = rawValues.map((cell) =>
    isMissingCell(cell) ? MISSING_CATEGORY : cell.trim(),
  );
  return { name, type, categorical };
}

interface FitContext {
  features: FeatureColumn[];
  yCodes: Int32Array;
  classNames: string[];
  nClasses: number;
  options: TreeOptions;
}

interface NumericCandidate {
  featureIndex: number;
  threshold: number;
  gain: number;
  missingSide: "left" | "right";
}

interface CategoryCandidate {
  featureIndex: number;
  category: string;
  gain: number;
}

function classCounts(ctx: FitContext, indices: number[]): Int32Array {
  const counts = new Int32Array(ctx.nClasses);
  for (const r of indices) counts[ctx.yCodes[r]]++;
  return counts;
}

function giniFromArrays(counts: Int32Array, total: number): number {
  if (total <= 0) return 0;
  let sumSq = 0;
  for (let c = 0; c < counts.length; c++) sumSq += counts[c] * counts[c];
  return 1 - sumSq / (total * total);
}

function giniFromSq(sumSq: number, total: number): number {
  if (total <= 0) return 0;
  return 1 - sumSq / (total * total);
}

function majorityClass(counts: Int32Array, classNames: string[]): string {
  let bestIdx = 0;
  let bestCount = -1;
  for (let c = 0; c < counts.length; c++) {
    if (counts[c] > bestCount) {
      bestCount = counts[c];
      bestIdx = c;
    }
  }
  return classNames[bestIdx];
}

function findNumericCandidate(
  ctx: FitContext,
  featureIndex: number,
  indices: number[],
): NumericCandidate | null {
  const values = ctx.features[featureIndex].numeric;
  if (!values) return null;
  const { minLeaf } = ctx.options;
  const nClasses = ctx.nClasses;
  const yCodes = ctx.yCodes;

  const pairs: { v: number; r: number }[] = [];
  const nonMissingCounts = new Int32Array(nClasses);
  let nonMissingTotal = 0;
  for (const r of indices) {
    const v = values[r];
    if (Number.isNaN(v)) continue;
    pairs.push({ v, r });
    nonMissingCounts[yCodes[r]]++;
    nonMissingTotal++;
  }
  if (nonMissingTotal < 2 * minLeaf) return null;

  pairs.sort((a, b) => (a.v - b.v) || (a.r - b.r));

  let parentSq = 0;
  for (let c = 0; c < nClasses; c++) parentSq += nonMissingCounts[c] * nonMissingCounts[c];
  const parentGini = giniFromSq(parentSq, nonMissingTotal);

  const leftCounts = new Int32Array(nClasses);
  const rightCounts = Int32Array.from(nonMissingCounts);
  let leftSq = 0;
  let rightSq = parentSq;
  let leftTotal = 0;
  let rightTotal = nonMissingTotal;

  let bestGain = 0;
  let bestThreshold = NaN;
  let bestLeftTotal = 0;

  for (let k = 0; k < pairs.length; k++) {
    const pair = pairs[k];
    const c = yCodes[pair.r];
    leftSq += 2 * leftCounts[c] + 1;
    leftCounts[c]++;
    leftTotal++;
    rightSq += -2 * rightCounts[c] + 1;
    rightCounts[c]--;
    rightTotal--;

    if (k === pairs.length - 1) break;
    const nextV = pairs[k + 1].v;
    if (nextV === pair.v) continue;
    if (leftTotal < minLeaf || rightTotal < minLeaf) continue;

    const gain =
      parentGini -
      (leftTotal / nonMissingTotal) * giniFromSq(leftSq, leftTotal) -
      (rightTotal / nonMissingTotal) * giniFromSq(rightSq, rightTotal);
    if (gain > bestGain + 1e-12) {
      bestGain = gain;
      bestThreshold = pair.v + (nextV - pair.v) / 2;
      bestLeftTotal = leftTotal;
    }
  }

  if (Number.isNaN(bestThreshold)) return null;
  return {
    featureIndex,
    threshold: bestThreshold,
    gain: bestGain,
    missingSide: bestLeftTotal >= nonMissingTotal - bestLeftTotal ? "left" : "right",
  };
}

function findCategoryCandidate(
  ctx: FitContext,
  featureIndex: number,
  indices: number[],
  nodeCounts: Int32Array,
): CategoryCandidate | null {
  const values = ctx.features[featureIndex].categorical;
  if (!values) return null;
  const { minLeaf, maxCategorySplits } = ctx.options;
  const nClasses = ctx.nClasses;
  const yCodes = ctx.yCodes;

  const groups = new Map<string, { counts: Int32Array; total: number }>();
  for (const r of indices) {
    const v = values[r];
    let group = groups.get(v);
    if (!group) {
      group = { counts: new Int32Array(nClasses), total: 0 };
      groups.set(v, group);
    }
    group.counts[yCodes[r]]++;
    group.total++;
  }
  if (groups.size < 2) return null;

  const total = indices.length;
  const parentGini = giniFromArrays(nodeCounts, total);

  const entries = Array.from(groups.entries())
    .map(([category, group]) => ({ category, counts: group.counts, total: group.total }))
    .sort((a, b) => (b.total - a.total) || compareStrings(a.category, b.category))
    .slice(0, maxCategorySplits);

  let bestGain = 0;
  let bestCategory: string | null = null;
  for (const entry of entries) {
    const leftTotal = entry.total;
    const rightTotal = total - leftTotal;
    if (leftTotal < minLeaf || rightTotal < minLeaf) continue;
    const rightCounts = new Int32Array(nClasses);
    for (let c = 0; c < nClasses; c++) rightCounts[c] = nodeCounts[c] - entry.counts[c];
    const gain =
      parentGini -
      (leftTotal / total) * giniFromArrays(entry.counts, leftTotal) -
      (rightTotal / total) * giniFromArrays(rightCounts, rightTotal);
    if (gain > bestGain + 1e-12) {
      bestGain = gain;
      bestCategory = entry.category;
    }
  }
  if (bestCategory === null) return null;
  return { featureIndex, category: bestCategory, gain: bestGain };
}

function chooseSplit(
  ctx: FitContext,
  indices: number[],
  nodeCounts: Int32Array,
  depth: number,
): TreeNode | null {
  let bestNumeric: NumericCandidate | null = null;
  let bestCategorical: CategoryCandidate | null = null;

  for (let f = 0; f < ctx.features.length; f++) {
    const feature = ctx.features[f];
    if (feature.type === "numeric") {
      const cand = findNumericCandidate(ctx, f, indices);
      if (cand && (!bestNumeric || cand.gain > bestNumeric.gain + 1e-12)) {
        bestNumeric = cand;
      }
    } else {
      const cand = findCategoryCandidate(ctx, f, indices, nodeCounts);
      if (cand && (!bestCategorical || cand.gain > bestCategorical.gain + 1e-12)) {
        bestCategorical = cand;
      }
    }
  }

  const preferNumeric =
    bestNumeric !== null &&
    (bestCategorical === null || bestNumeric.gain >= bestCategorical.gain);

  if (bestNumeric && preferNumeric) {
    const cand = bestNumeric;
    const values = ctx.features[cand.featureIndex].numeric!;
    const left: number[] = [];
    const right: number[] = [];
    for (const r of indices) {
      const v = values[r];
      if (Number.isNaN(v)) {
        if (cand.missingSide === "left") left.push(r);
        else right.push(r);
      } else if (v <= cand.threshold) {
        left.push(r);
      } else {
        right.push(r);
      }
    }
    if (left.length === 0 || right.length === 0) return null;
    return {
      kind: "split",
      featureIndex: cand.featureIndex,
      type: "numeric",
      threshold: cand.threshold,
      missingSide: cand.missingSide,
      left: grow(ctx, left, depth + 1),
      right: grow(ctx, right, depth + 1),
    };
  }

  if (bestCategorical) {
    const cand = bestCategorical;
    const values = ctx.features[cand.featureIndex].categorical!;
    const left: number[] = [];
    const right: number[] = [];
    for (const r of indices) {
      if (values[r] === cand.category) left.push(r);
      else right.push(r);
    }
    if (left.length === 0 || right.length === 0) return null;
    return {
      kind: "split",
      featureIndex: cand.featureIndex,
      type: "categorical",
      category: cand.category,
      left: grow(ctx, left, depth + 1),
      right: grow(ctx, right, depth + 1),
    };
  }

  return null;
}

function grow(ctx: FitContext, indices: number[], depth: number): TreeNode {
  const counts = classCounts(ctx, indices);
  const label = majorityClass(counts, ctx.classNames);

  let pure = false;
  for (let c = 0; c < ctx.nClasses; c++) {
    if (counts[c] === indices.length) {
      pure = true;
      break;
    }
  }
  if (pure || depth >= ctx.options.maxDepth || indices.length < 2 * ctx.options.minLeaf) {
    return { kind: "leaf", label };
  }

  const split = chooseSplit(ctx, indices, counts, depth);
  return split ?? { kind: "leaf", label };
}

export function fitTree(
  features: FeatureColumn[],
  y: string[],
  options: Partial<TreeOptions> = {},
  trainIndices?: number[],
): TreeNode {
  const opts: TreeOptions = { ...DEFAULT_TREE_OPTIONS, ...options };
  const classNames = Array.from(new Set(y)).sort(compareStrings);
  const codeOf = new Map<string, number>();
  classNames.forEach((name, idx) => codeOf.set(name, idx));
  const yCodes = new Int32Array(y.length);
  for (let i = 0; i < y.length; i++) yCodes[i] = codeOf.get(y[i])!;

  const ctx: FitContext = {
    features,
    yCodes,
    classNames,
    nClasses: classNames.length,
    options: opts,
  };
  const indices = trainIndices ?? Array.from({ length: y.length }, (_, i) => i);
  return grow(ctx, indices, 0);
}

export function predictTree(tree: TreeNode, features: FeatureColumn[], rowIndex: number): string {
  let node = tree;
  while (node.kind === "split") {
    const feature = features[node.featureIndex];
    if (node.type === "numeric") {
      const v = feature.numeric![rowIndex];
      if (Number.isNaN(v)) {
        node = node.missingSide === "left" ? node.left : node.right;
      } else {
        node = v <= node.threshold ? node.left : node.right;
      }
    } else {
      node = feature.categorical![rowIndex] === node.category ? node.left : node.right;
    }
  }
  return node.label;
}
