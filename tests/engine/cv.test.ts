import { describe, expect, it } from "vitest";
import {
  bootstrapCi,
  pairedBootstrapDeltaCi,
  runCv,
  stratifiedKFolds,
} from "../../src/engine/cv";
import { mulberry32 } from "../../src/engine/rng";
import { buildFeatureColumn, type FeatureColumn } from "../../src/engine/tree";

function makeData(n: number): { features: FeatureColumn[]; y: string[] } {
  const x: string[] = [];
  const y: string[] = [];
  for (let i = 0; i < n; i++) {
    const value = i % 10;
    x.push(String(value));
    y.push(value < 5 ? "low" : "high");
  }
  return { features: [buildFeatureColumn("x", "numeric", x)], y };
}

describe("stratifiedKFolds", () => {
  it("is deterministic for a seed and balances classes across folds", () => {
    const y = [...Array(40).fill("a"), ...Array(20).fill("b")];
    const foldA = stratifiedKFolds(y, 5, mulberry32(123));
    const foldB = stratifiedKFolds(y, 5, mulberry32(123));
    expect(foldA).toEqual(foldB);
    for (let f = 0; f < 5; f++) {
      let a = 0;
      let b = 0;
      for (let i = 0; i < y.length; i++) {
        if (foldA[i] !== f) continue;
        if (y[i] === "a") a++;
        else b++;
      }
      expect(a).toBe(8);
      expect(b).toBe(4);
    }
  });

  it("changes when the seed changes", () => {
    const y = Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? "a" : "b"));
    const foldA = stratifiedKFolds(y, 5, mulberry32(1));
    const foldB = stratifiedKFolds(y, 5, mulberry32(2));
    expect(foldA).not.toEqual(foldB);
  });
});

describe("runCv", () => {
  it("reaches perfect accuracy on a separable fixture and is deterministic", () => {
    const { features, y } = makeData(100);
    const first = runCv(features, y, { k: 5, seed: 42 });
    const second = runCv(features, y, { k: 5, seed: 42 });
    expect(first.accuracy).toBe(1);
    expect(first.ci).toEqual([1, 1]);
    expect(first.foldAccuracies).toEqual([1, 1, 1, 1, 1]);
    expect(first.oof).toEqual(second.oof);
    expect(Array.from(first.correct)).toEqual(Array.from(second.correct));
  });

  it("returns a bootstrap CI bracketing the accuracy on noisy data", () => {
    const { features, y } = makeData(100);
    const flipped = y.map((label, i) => (i % 17 === 0 ? (label === "low" ? "high" : "low") : label));
    const result = runCv(features, flipped, { k: 5, seed: 42 });
    expect(result.accuracy).toBeLessThan(1);
    expect(result.ci[0]).toBeLessThanOrEqual(result.accuracy);
    expect(result.ci[1]).toBeGreaterThanOrEqual(result.accuracy);
  });

  it("uses k folds and predicts every row out-of-fold", () => {
    const { features, y } = makeData(60);
    const result = runCv(features, y, { k: 3, seed: 9 });
    expect(result.k).toBe(3);
    expect(result.oof.length).toBe(60);
    expect(result.oof.every((p) => p === "low" || p === "high")).toBe(true);
  });
});

describe("bootstrap helpers", () => {
  it("computes a CI for an all-correct vector", () => {
    const correct = new Uint8Array(50).fill(1);
    expect(bootstrapCi(correct, 42)).toEqual([1, 1]);
  });

  it("returns a deterministic paired delta CI", () => {
    const perfect = new Uint8Array(80).fill(1);
    const half = new Uint8Array(80);
    for (let i = 0; i < 40; i++) half[i] = 1;
    const first = pairedBootstrapDeltaCi(perfect, half, 7);
    const second = pairedBootstrapDeltaCi(perfect, half, 7);
    expect(first).toEqual(second);
    expect(first[0]).toBeGreaterThan(0);
    expect(first[1]).toBeLessThanOrEqual(1);
  });
});
