// Post-deploy check against the live GitHub Pages URL.
import { chromium } from "@playwright/test";

const URL = process.argv[2] ?? "https://kabir08.github.io/leaklens/";

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const failures = [];
  page.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) =>
    failures.push(`requestfailed: ${request.url()} (${request.failure()?.errorText ?? "unknown"})`),
  );

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.getByTestId("demo-planted").click();
  await page.getByTestId("run-audit").click();
  const verdict = await page.getByTestId("verdict").getAttribute("data-verdict", { timeout: 15000 });
  const baseline = await page.getByTestId("baseline-accuracy").innerText();
  const findingCount = await page.getByTestId("finding").count();
  if (verdict !== "leak_detected") failures.push(`unexpected verdict: ${verdict}`);
  if (findingCount < 1) failures.push("no findings rendered");

  await page.getByTestId("demo-clean").click();
  await page.getByTestId("run-audit").click();
  const cleanVerdict = await page.getByTestId("verdict").getAttribute("data-verdict", { timeout: 15000 });
  if (cleanVerdict !== "no_strong_signals") failures.push(`unexpected clean verdict: ${cleanVerdict}`);

  console.log(JSON.stringify({ URL, verdict, baseline, findingCount, cleanVerdict, failures }, null, 2));
  if (failures.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
