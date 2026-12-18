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
  await expect(page.getByRole("heading", { name: "LeakLens" })).toBeVisible();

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
