import { describe, expect, it } from "vitest";
import { audit } from "../src/engine/audit";
import { serializeReport } from "../src/engine/report";
import { loadDataset } from "../src/engine/csv";
import { CLEAN_CONTROL_CSV, PLANTED_LEAK_CSV } from "../src/demoData";
import type { AuditReport, Dataset } from "../src/engine/types";

function load(name: string, csv: string): Dataset {
  const result = loadDataset(name, csv);
  if (!result.dataset) throw new Error(result.error ?? "failed to load demo dataset");
  return result.dataset;
}

function summarize(report: AuditReport) {
  return {
    verdict: report.summary.verdict,
    baseline: report.summary.baselineAccuracy,
    ci: [report.summary.baselineLow, report.summary.baselineHigh],
    majority: report.summary.majorityAccuracy,
    findings: report.findings.map((f) => `${f.severity}:${f.id}`),
    ablations: report.ablations
      .map((a) => `${a.feature}:with=${a.accuracyWithout},delta=${a.delta},ci=[${a.deltaLow},${a.deltaHigh}],flagged=${a.flagged}`)
      .join(" | "),
    singles: report.singleFeature
      .map((s) => `${s.feature}:acc=${s.accuracy},null95=${s.permutation95},shortcut=${s.shortcut}`)
      .join(" | "),
  };
}

describe("demo fixtures — acceptance gate", () => {
  const planted = load("planted-leak.csv", PLANTED_LEAK_CSV);
  const clean = load("clean-control.csv", CLEAN_CONTROL_CSV);
  const plantedReport = audit(planted, { target: "outcome", splitColumn: null, seed: 42, folds: 5 });
  const cleanReport = audit(clean, { target: "outcome", splitColumn: null, seed: 42, folds: 5 });

  it("prints the demo evidence summary", () => {
    console.log("PLANTED", JSON.stringify(summarize(plantedReport), null, 2));
    console.log("CLEAN", JSON.stringify(summarize(cleanReport), null, 2));
    expect(plantedReport).toBeDefined();
  });

  it("flags the planted leak with an ablation delta and supporting findings", () => {
    expect(plantedReport.summary.verdict).toBe("leak_detected");

    const ablation = plantedReport.ablations.find((a) => a.feature === "batch_code");
    expect(ablation).toBeDefined();
    expect(ablation?.flagged).toBe(true);
    expect(ablation?.severity).toBe("high");
    expect(ablation?.delta).toBeGreaterThanOrEqual(0.05);
    expect(ablation?.deltaLow).toBeGreaterThan(0);

    const finding = plantedReport.findings.find((f) => f.id === "ablation_culprit:batch_code");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("high");
    expect(finding?.dropColumns).toEqual(["batch_code"]);
    expect(finding?.evidence.delta).toBe(ablation?.delta);
    expect(finding?.evidence.accuracyWith).toBeGreaterThan(0.95);

    expect(plantedReport.findings.some((f) => f.id === "id_like:sample_id" && f.severity === "medium")).toBe(true);
    expect(plantedReport.findings.some((f) => f.id === "duplicate_rows")).toBe(true);
    expect(
      plantedReport.findings.some(
        (f) => f.id === "single_feature_shortcut:batch_code" && f.severity === "high",
      ),
    ).toBe(true);
    expect(plantedReport.findings.every((f) => f.columns.includes("outcome") === false)).toBe(true);
  });

  it("does not flag the clean control at the same thresholds", () => {
    expect(cleanReport.summary.verdict).toBe("no_strong_signals");
    expect(cleanReport.findings.some((f) => f.severity === "high" || f.severity === "medium")).toBe(false);
    expect(cleanReport.ablations.every((a) => !a.flagged)).toBe(true);
    expect(cleanReport.singleFeature.every((s) => !s.shortcut)).toBe(true);
    expect(cleanReport.summary.baselineAccuracy).not.toBeNull();
    expect(cleanReport.summary.baselineAccuracy as number).toBeGreaterThan(0.6);
    expect(cleanReport.summary.baselineAccuracy as number).toBeLessThan(0.95);
  });

  it("keeps the key evidence when the seed changes", () => {
    const seeded = audit(planted, { target: "outcome", splitColumn: null, seed: 7, folds: 5 });
    expect(seeded.findings.some((f) => f.id === "ablation_culprit:batch_code")).toBe(true);
    expect(seeded.findings.some((f) => f.id === "single_feature_shortcut:batch_code")).toBe(true);
    expect(seeded.findings.some((f) => f.id === "id_like:sample_id")).toBe(true);
    expect(seeded.findings.some((f) => f.id === "duplicate_rows")).toBe(true);

    const cleanSeeded = audit(clean, { target: "outcome", splitColumn: null, seed: 7, folds: 5 });
    expect(cleanSeeded.summary.verdict).toBe("no_strong_signals");
    expect(cleanSeeded.findings.some((f) => f.severity === "high" || f.severity === "medium")).toBe(false);
  });

  it("is byte-for-byte deterministic for identical inputs", () => {
    const againPlanted = audit(planted, { target: "outcome", splitColumn: null, seed: 42, folds: 5 });
    const againClean = audit(clean, { target: "outcome", splitColumn: null, seed: 42, folds: 5 });
    expect(serializeReport(againPlanted)).toBe(serializeReport(plantedReport));
    expect(serializeReport(againClean)).toBe(serializeReport(cleanReport));
    expect(againPlanted.findings).toEqual(plantedReport.findings);
  });

  it("shows the demo headline numbers the README quotes", () => {
    const baseline = plantedReport.summary.baselineAccuracy as number;
    const without = plantedReport.ablations.find((a) => a.feature === "batch_code")?.accuracyWithout as number;
    expect(Math.round(baseline * 100)).toBeGreaterThanOrEqual(95);
    expect(Math.round(without * 100)).toBeLessThan(85);
  });
});
