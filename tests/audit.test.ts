import { describe, expect, it } from "vitest";
import { AuditError, audit } from "../src/engine/audit";
import { buildCleanedCsv } from "../src/engine/clean";
import { loadDataset } from "../src/engine/csv";
import type { Dataset, Finding } from "../src/engine/types";
import {
  BINARY_NUMERIC_TARGET_CSV,
  CONSTANT_COLUMN_CSV,
  CONTINUOUS_TARGET_CSV,
  DUPLICATE_FEATURE_CSV,
  DUPLICATE_ROWS_CSV,
  ID_LIKE_CSV,
  IMBALANCE_CSV,
  QUOTED_MISSING_CSV,
  TINY_CSV,
  TRAIN_TEST_LEAK_CSV,
} from "./fixtures/smallFixtures";

function load(csv: string): Dataset {
  const result = loadDataset("fixture", csv);
  if (!result.dataset) throw new Error(result.error ?? "failed to load fixture");
  return result.dataset;
}

function byId(report: { findings: Finding[] }, id: string): Finding | undefined {
  return report.findings.find((f) => f.id === id);
}

describe("structural checks", () => {
  it("flags exact duplicate rows at the 10% threshold", () => {
    const report = audit(load(DUPLICATE_ROWS_CSV), { target: "label", splitColumn: null, seed: 42, folds: 5 });
    const finding = byId(report, "duplicate_rows");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("high");
    expect(finding?.evidence.duplicateRows).toBe(3);
    expect(finding?.evidence.dataRows).toBe(30);
  });

  it("flags duplicate feature columns and suggests dropping the copy", () => {
    const report = audit(load(DUPLICATE_FEATURE_CSV), { target: "label", splitColumn: null, seed: 42, folds: 5 });
    const finding = byId(report, "duplicate_features:a|a_copy");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("medium");
    expect(finding?.columns).toEqual(["a", "a_copy"]);
    expect(finding?.dropColumns).toEqual(["a_copy"]);
  });

  it("flags constant columns as low severity", () => {
    const report = audit(load(CONSTANT_COLUMN_CSV), { target: "label", splitColumn: null, seed: 42, folds: 5 });
    const finding = byId(report, "constant_column:const_col");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("low");
    expect(finding?.dropColumns).toEqual(["const_col"]);
  });

  it("flags ID-like columns but not ordinary numeric features", () => {
    const report = audit(load(ID_LIKE_CSV), { target: "label", splitColumn: null, seed: 42, folds: 5 });
    const finding = byId(report, "id_like:user_id");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("medium");
    expect(finding?.evidence.reason).toBe("name_hint");
    expect(report.findings.some((f) => f.id === "id_like:x")).toBe(false);
  });

  it("auto-detects a split column and flags train/test overlap", () => {
    const report = audit(load(TRAIN_TEST_LEAK_CSV), { target: "label", seed: 42, folds: 5 });
    expect(report.dataset.splitColumn).toBe("split");
    const finding = byId(report, "train_test_contamination");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("high");
    expect(finding?.evidence.overlapRows).toBe(30);
    expect(finding?.evidence.overlapSignatures).toBe(10);
    expect(report.ablations.some((a) => a.feature === "split")).toBe(false);
  });

  it("reports class imbalance as a low-severity note", () => {
    const report = audit(load(IMBALANCE_CSV), { target: "label", splitColumn: null, seed: 42, folds: 5 });
    const finding = byId(report, "class_imbalance");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("low");
    expect(finding?.evidence.minorityClass).toBe("rare");
    expect(Number(finding?.evidence.minorityShare)).toBe(0.1);
  });

  it("skips CV and ablation on tiny datasets with a low-confidence note", () => {
    const report = audit(load(TINY_CSV), { target: "label", splitColumn: null, seed: 42, folds: 5 });
    expect(report.summary.cvSkipped).toContain("cross-validation and ablation were skipped");
    expect(report.summary.baselineAccuracy).toBeNull();
    expect(report.ablations).toEqual([]);
    expect(report.summary.lowConfidence).toBe(true);
    expect(report.summary.verdict).toBe("no_strong_signals");
  });

  it("rejects continuous targets and accepts numeric binary targets", () => {
    expect(() =>
      audit(load(CONTINUOUS_TARGET_CSV), { target: "price", splitColumn: null, seed: 42, folds: 5 }),
    ).toThrowError(AuditError);
    expect(() =>
      audit(load(CONTINUOUS_TARGET_CSV), { target: "price", splitColumn: null, seed: 42, folds: 5 }),
    ).toThrowError(/looks continuous/);

    const report = audit(load(BINARY_NUMERIC_TARGET_CSV), { target: "outcome", splitColumn: null, seed: 42, folds: 5 });
    expect(report.summary.baselineAccuracy).toBe(1);
    const shortcut = byId(report, "single_feature_shortcut:x");
    expect(shortcut).toBeDefined();
    expect(shortcut?.severity).toBe("high");
    const ablation = byId(report, "ablation_culprit:x");
    expect(ablation).toBeDefined();
    expect(ablation?.dropColumns).toEqual(["x"]);
  });

  it("handles quoted fields, missing values and missing labels", () => {
    const dataset = load(QUOTED_MISSING_CSV);
    const report = audit(dataset, { target: "label", splitColumn: null, seed: 42, folds: 5 });
    expect(report.dataset.rows).toBe(4);
    expect(report.dataset.analyzedRows).toBe(4);
    expect(report.summary.cvSkipped).not.toBeNull();
  });

  it("throws a clear error when the target or split column is missing", () => {
    const dataset = load(IMBALANCE_CSV);
    expect(() => audit(dataset, { target: "nope", splitColumn: null, seed: 42, folds: 5 })).toThrowError(
      /was not found/,
    );
    expect(() => audit(dataset, { target: "label", splitColumn: "nope", seed: 42, folds: 5 })).toThrowError(
      /Split column/,
    );
    expect(() => audit(dataset, { target: "label", splitColumn: "label", seed: 42, folds: 5 })).toThrowError(
      /cannot also be the target/,
    );
  });
});

describe("cleaned CSV export", () => {
  it("drops selected columns and duplicate rows and re-quotes fields", () => {
    const dataset = load(QUOTED_MISSING_CSV);
    const csv = buildCleanedCsv(
      dataset,
      { dropColumns: ["city"], dedupeRows: true, protect: ["label"] },
    );
    expect(csv).toBe(
      [
        "name,score,label",
        '"a, b",1.5,yes',
        "c,,no",
        '"e, f",2.5,yes',
        "g,3.5,no",
        "",
      ].join("\n"),
    );
  });

  it("removes exact duplicate rows after column projection and never drops protected columns", () => {
    const dataset = load(DUPLICATE_ROWS_CSV);
    const csv = buildCleanedCsv(dataset, {
      dropColumns: ["y", "label"],
      dedupeRows: true,
      protect: ["label"],
    });
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("x,label");
    expect(lines.length).toBe(28);
  });
});
