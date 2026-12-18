import { pairedBootstrapDeltaCi, runCv } from "./cv";
import { streamSeed } from "./rng";
import { compareStrings, round } from "./stats";
import { THRESHOLDS } from "./thresholds";
import type { FeatureColumn } from "./tree";
import type { AblationResult, SingleFeatureResult } from "./types";

export interface AblationInput {
  features: FeatureColumn[];
  y: string[];
  k: number;
  seed: number;
  baselineCorrect: Uint8Array;
  baselineAccuracy: number;
  singleFeature: SingleFeatureResult[];
}

export interface AblationOutput {
  ablations: AblationResult[];
  capped: boolean;
}

export function runAblations(input: AblationInput): AblationOutput {
  const { features, y, k, seed, baselineCorrect, baselineAccuracy } = input;
  let selected = features;
  let capped = false;

  if (features.length > THRESHOLDS.maxAblationFeatures) {
    capped = true;
    const score = new Map<string, number>();
    for (const result of input.singleFeature) score.set(result.feature, result.accuracy);
    selected = features
      .slice()
      .sort(
        (a, b) =>
          (score.get(b.name) ?? 0) - (score.get(a.name) ?? 0) ||
          compareStrings(a.name, b.name),
      )
      .slice(0, THRESHOLDS.maxAblationFeatures);
  }

  const ablations: AblationResult[] = [];
  for (const feature of selected) {
    const without = features.filter((f) => f.name !== feature.name);
    const result = runCv(without, y, { k, seed });
    const rawDelta = baselineAccuracy - result.accuracy;
    const [rawLow, rawHigh] = pairedBootstrapDeltaCi(
      baselineCorrect,
      result.correct,
      streamSeed(seed, `delta:${feature.name}`),
    );
    const flagged = rawDelta >= THRESHOLDS.ablationFlagDelta && rawLow > 0;
    const severity = flagged
      ? rawDelta >= THRESHOLDS.ablationHighDelta
        ? "high"
        : "medium"
      : null;
    ablations.push({
      feature: feature.name,
      accuracyWithout: round(result.accuracy, 4),
      delta: round(rawDelta, 4),
      deltaLow: round(rawLow, 4),
      deltaHigh: round(rawHigh, 4),
      flagged,
      severity,
    });
  }
  return { ablations, capped };
}
