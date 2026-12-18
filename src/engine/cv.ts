import { mulberry32, shuffleInPlace, streamSeed } from "./rng";
import { compareStrings, percentile } from "./stats";
import { THRESHOLDS } from "./thresholds";
import { fitTree, predictTree, type FeatureColumn, type TreeOptions } from "./tree";

export interface CvResult {
  accuracy: number;
  correct: Uint8Array;
  oof: string[];
  ci: [number, number];
  foldAccuracies: number[];
  k: number;
}

export function stratifiedKFolds(y: string[], k: number, rng: () => number): number[] {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < y.length; i++) {
    const label = y[i];
    let bucket = groups.get(label);
    if (!bucket) {
      bucket = [];
      groups.set(label, bucket);
    }
    bucket.push(i);
  }
  const classes = Array.from(groups.keys()).sort(compareStrings);
  const foldOf = new Array<number>(y.length).fill(0);
  let nextFold = 0;
  for (const cls of classes) {
    const indices = groups.get(cls)!;
    shuffleInPlace(indices, rng);
    for (const row of indices) {
      foldOf[row] = nextFold % k;
      nextFold++;
    }
  }
  return foldOf;
}

export function bootstrapCi(
  correct: Uint8Array,
  seed: number,
  resamples: number = THRESHOLDS.bootstrapResamples,
): [number, number] {
  const n = correct.length;
  if (n === 0) return [NaN, NaN];
  const rng = mulberry32(seed);
  const accs: number[] = new Array(resamples);
  for (let b = 0; b < resamples; b++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += correct[Math.floor(rng() * n)];
    accs[b] = sum / n;
  }
  accs.sort((a, b) => a - b);
  return [percentile(accs, 0.025), percentile(accs, 0.975)];
}

export function pairedBootstrapDeltaCi(
  correctA: Uint8Array,
  correctB: Uint8Array,
  seed: number,
  resamples: number = THRESHOLDS.bootstrapResamples,
): [number, number] {
  const n = correctA.length;
  if (n === 0 || n !== correctB.length) return [NaN, NaN];
  const rng = mulberry32(seed);
  const deltas: number[] = new Array(resamples);
  for (let b = 0; b < resamples; b++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(rng() * n);
      sum += correctA[idx] - correctB[idx];
    }
    deltas[b] = sum / n;
  }
  deltas.sort((a, b) => a - b);
  return [percentile(deltas, 0.025), percentile(deltas, 0.975)];
}

export interface RunCvOptions {
  k: number;
  seed: number;
  treeOptions?: Partial<TreeOptions>;
  foldStream?: string;
  ciSeed?: number;
}

export function runCv(features: FeatureColumn[], y: string[], options: RunCvOptions): CvResult {
  const k = Math.max(2, options.k);
  const n = y.length;
  const foldRng = mulberry32(streamSeed(options.seed, options.foldStream ?? "folds"));
  const foldOf = stratifiedKFolds(y, k, foldRng);
  const oof = new Array<string>(n).fill("");
  const foldAccuracies: number[] = [];

  for (let f = 0; f < k; f++) {
    const trainIdx: number[] = [];
    const testIdx: number[] = [];
    for (let i = 0; i < n; i++) {
      if (foldOf[i] === f) testIdx.push(i);
      else trainIdx.push(i);
    }
    if (trainIdx.length === 0 || testIdx.length === 0) {
      foldAccuracies.push(NaN);
      continue;
    }
    const tree = fitTree(features, y, options.treeOptions, trainIdx);
    let ok = 0;
    for (const r of testIdx) {
      const predicted = predictTree(tree, features, r);
      oof[r] = predicted;
      if (predicted === y[r]) ok++;
    }
    foldAccuracies.push(ok / testIdx.length);
  }

  const correct = new Uint8Array(n);
  let totalCorrect = 0;
  for (let i = 0; i < n; i++) {
    if (oof[i] === y[i]) {
      correct[i] = 1;
      totalCorrect++;
    }
  }
  const accuracy = n === 0 ? NaN : totalCorrect / n;
  const ci = bootstrapCi(correct, options.ciSeed ?? streamSeed(options.seed, "ci"));
  return { accuracy, correct, oof, ci, foldAccuracies, k };
}
