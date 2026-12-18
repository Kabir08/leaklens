import { expect, test } from "@playwright/test";

test("planted leak demo is flagged with ablation evidence, clean control is not", async ({
  page,
}) => {
  const externalRequests: string[] = [];
  const allowedOrigin = "http://127.0.0.1:4173";

  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(allowedOrigin) && !url.startsWith("blob:") && !url.startsWith("data:")) {
      externalRequests.push(url);
    }
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "LeakLens", level: 1, exact: true })).toBeVisible();

  // Methodology is available before any audit runs, with anchor targets and live thresholds.
  const methodology = page.getByTestId("methodology");
  await expect(methodology).toBeVisible();
  await expect(methodology).toContainText("Methodology — how LeakLens decides");
  await expect(page.getByTestId("methodology-rules")).toContainText("ablation_culprit");
  await expect(page.getByTestId("methodology-rules")).toContainText("single_feature_shortcut");
  await expect(page.getByTestId("methodology-thresholds")).toContainText("10 pp");
  await expect(page.getByTestId("methodology-thresholds")).toContainText("15 pp");
  await expect(page.getByTestId("methodology-thresholds")).toContainText("90%");
  await expect(page.getByTestId("methodology-thresholds")).toContainText("30 per feature");
  await expect(page.getByTestId("methodology-thresholds")).toContainText("500");
  await expect(methodology).toContainText("Evidence, not proof");
  for (const check of [
    "duplicate_rows",
    "duplicate_features",
    "constant_column",
    "id_like",
    "single_feature_shortcut",
    "train_test_contamination",
    "class_imbalance",
    "ablation_culprit",
  ]) {
    await expect(page.locator(`#method-${check}`)).toHaveCount(1);
  }
  await expect(page.locator('a.header-link[href="#methodology"]')).toHaveCount(1);

  // Dated comparison with similar and current solutions is visible before any audit.
  const comparison = page.getByTestId("comparison");
  await expect(comparison).toBeVisible();
  await expect(comparison).toContainText("Similar and current solutions — accessed 2026-12-18");
  await expect(comparison).toContainText("Cleanlab");
  await expect(comparison).toContainText("DataCourt");
  await expect(comparison).toContainText("99.5% → 70.6%");
  await expect(page.locator('a.header-link[href="#comparison"]')).toHaveCount(1);

  // Planted leak demo
  await page.getByTestId("demo-planted").click();
  await expect(page.getByTestId("dataset-info")).toContainText("planted-leak.csv");
  await expect(page.getByTestId("target-select")).toHaveValue("outcome");
  await page.getByTestId("run-audit").click();

  await expect(page.getByTestId("verdict")).toHaveAttribute("data-verdict", "leak_detected", {
    timeout: 15000,
  });
  await expect(page.getByTestId("verdict")).toContainText("Leak detected");
  await expect(page.getByTestId("baseline-accuracy")).toContainText("%");

  const plantedFindings = page.getByTestId("finding");
  await expect(plantedFindings.filter({ hasText: 'Dropping "batch_code"' })).toBeVisible();
  await expect(
    plantedFindings.filter({ hasText: "Single feature predicts the target almost perfectly" }),
  ).toHaveCount(1);
  await expect(plantedFindings.filter({ hasText: "ID-like column: sample_id" })).toBeVisible();
  await expect(plantedFindings.filter({ hasText: "exact duplicate" })).toBeVisible();

  await expect(page.getByTestId("ablation-chart")).toBeVisible();
  await expect(page.getByTestId("ablation-chart")).toContainText("batch_code");
  await expect(page.getByTestId("ablation-chart")).toContainText("%");

  await expect(page.getByTestId("export-json")).toBeEnabled();
  await expect(page.getByTestId("export-cleaned")).toBeEnabled();

  // Each finding links to the matching rule row in the methodology table.
  const findingLinks = page.locator('[data-testid="finding"] a.rule-link');
  await expect(findingLinks.filter({ hasText: "How this is determined" }).first()).toBeVisible();
  await expect(
    page.locator('[data-testid="finding"] a.rule-link[href="#method-ablation_culprit"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-testid="finding"] a.rule-link[href="#method-single_feature_shortcut"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-testid="finding"] a.rule-link[href="#method-id_like"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-testid="finding"] a.rule-link[href="#method-duplicate_rows"]'),
  ).toHaveCount(1);
  const linkCount = await findingLinks.count();
  for (let i = 0; i < linkCount; i++) {
    const href = await findingLinks.nth(i).getAttribute("href");
    expect(href).not.toBeNull();
    await expect(page.locator(href as string)).toHaveCount(1);
  }

  // JSON export downloads a valid report with the same findings.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-json").click(),
  ]);
  expect(download.suggestedFilename()).toBe("planted-leak.leaklens-report.json");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const report = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(report.tool).toBe("LeakLens");
  expect(report.summary.verdict).toBe("leak_detected");
  expect(report.findings.length).toBeGreaterThan(0);

  // Clean control: same thresholds, no high/medium findings.
  await page.getByTestId("demo-clean").click();
  await expect(page.getByTestId("dataset-info")).toContainText("clean-control.csv");
  await page.getByTestId("run-audit").click();
  await expect(page.getByTestId("verdict")).toHaveAttribute("data-verdict", "no_strong_signals", {
    timeout: 15000,
  });
  await expect(page.getByTestId("verdict")).toContainText("No strong leakage signals");
  await expect(page.locator('[data-testid="finding"][data-severity="high"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="finding"][data-severity="medium"]')).toHaveCount(0);
  await expect(page.getByTestId("ablation-chart")).toBeVisible();

  expect(externalRequests).toEqual([]);
});
