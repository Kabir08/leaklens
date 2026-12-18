// Captures README screenshots from the built app (dist/). Run after `npm run build`.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "docs/screenshots");
const PORT = 4174;

function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolvePromise, reject) => {
    const tick = async () => {
      try {
        const res = await fetch(url);
        if (res.ok) return resolvePromise();
      } catch {
        // retry
      }
      if (Date.now() - start > timeoutMs) return reject(new Error("preview server did not start"));
      setTimeout(tick, 200);
    };
    void tick();
  });
}

const server = spawn(
  "npx",
  ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
  { cwd: ROOT, stdio: "ignore" },
);

try {
  await waitForServer(`http://127.0.0.1:${PORT}/`);
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });

  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.getByTestId("demo-planted").click();
  await page.getByTestId("run-audit").click();
  await page.getByTestId("verdict").waitFor();
  await page.getByTestId("verdict").scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(OUT, "planted-leak.png"), fullPage: true });
  await page.locator("#methodology").screenshot({ path: resolve(OUT, "methodology.png") });

  await page.getByTestId("demo-clean").click();
  await page.getByTestId("run-audit").click();
  await page.getByTestId("verdict").waitFor();
  await page.screenshot({ path: resolve(OUT, "clean-control.png"), fullPage: true });

  await browser.close();
  console.log("Screenshots written to docs/screenshots/");
} finally {
  server.kill("SIGTERM");
}
