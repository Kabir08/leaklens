export const THRESHOLDS = {
  seedDefault: 42,
  foldsDefault: 5,
  bootstrapResamples: 500,
  permutationRuns: 30,
  minRowsForCv: 20,
  lowConfidenceRows: 100,
  ablationFlagDelta: 0.1,
  ablationHighDelta: 0.15,
  shortcutMinAccuracy: 0.9,
  duplicateHighFraction: 0.1,
  duplicateMediumFraction: 0.01,
  imbalanceMinorityShare: 0.2,
  idLikeUniqueRatio: 0.98,
  idLikeMinRows: 20,
  maxAblationFeatures: 40,
  maxTreeDepth: 6,
  minLeaf: 1,
  numericSplitCandidates: 32,
  maxCategorySplits: 20,
  maxTargetDistinct: 20,
  maxTargetDistinctRatio: 0.2,
  maxRows: 20000,
  maxColumns: 200,
  maxFileBytes: 10 * 1024 * 1024,
} as const;

export const ENGINE_VERSION = "1.0.0";

export function thresholdsRecord(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of Object.keys(THRESHOLDS).sort()) {
    out[key] = THRESHOLDS[key as keyof typeof THRESHOLDS];
  }
  return out;
}
