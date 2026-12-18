import { useState } from "react";
import { AuditError, audit } from "./engine/audit";
import { detectSplitColumn } from "./engine/checks";
import { buildCleanedCsv } from "./engine/clean";
import { loadDataset } from "./engine/csv";
import { serializeReport } from "./engine/report";
import type { AuditReport, Dataset } from "./engine/types";
import { AblationChart } from "./ui/AblationChart";
import { ColumnMapping } from "./ui/ColumnMapping";
import { Comparison } from "./ui/Comparison";
import { Dropzone } from "./ui/Dropzone";
import { ExportBar } from "./ui/ExportBar";
import { FindingsList } from "./ui/FindingsList";
import { Methodology } from "./ui/Methodology";
import { SamplePicker } from "./ui/SamplePicker";
import { SummaryCards } from "./ui/SummaryCards";
import { VerdictBanner } from "./ui/VerdictBanner";

const TARGET_HINTS = ["outcome", "target", "label", "class", "y", "result", "diagnosis"];

function guessTarget(dataset: Dataset): string {
  for (const hint of TARGET_HINTS) {
    const match = dataset.header.find((name) => name.toLowerCase() === hint);
    if (match) return match;
  }
  return "";
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function baseName(name: string): string {
  const cleaned = name.replace(/\.csv$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "-");
  return cleaned === "" ? "dataset" : cleaned;
}

export default function App() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const [target, setTarget] = useState("");
  const [splitChoice, setSplitChoice] = useState("");
  const [seedText, setSeedText] = useState("42");
  const [foldsText, setFoldsText] = useState("5");

  const [running, setRunning] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [droppedColumns, setDroppedColumns] = useState<string[]>([]);
  const [dedupe, setDedupe] = useState(true);

  function clearResult() {
    setReport(null);
    setAuditError(null);
    setDroppedColumns([]);
  }

  function handleLoad(name: string, csv: string) {
    const result = loadDataset(name, csv);
    if (!result.dataset) {
      setDataset(null);
      clearResult();
      setLoadError(result.error ?? "Could not parse that CSV.");
      return;
    }
    setLoadError(null);
    setDataset(result.dataset);
    setSourceName(name);
    clearResult();
    const guess = guessTarget(result.dataset);
    setTarget(guess);
    setSplitChoice(detectSplitColumn(result.dataset, guess) ?? "");
    setDedupe(true);
  }

  function handleTargetChange(value: string) {
    setTarget(value);
    if (dataset) {
      setSplitChoice(detectSplitColumn(dataset, value) ?? "");
    }
    clearResult();
  }

  function handleSplitChange(value: string) {
    setSplitChoice(value);
    clearResult();
  }

  function handleSeedChange(value: string) {
    setSeedText(value);
    clearResult();
  }

  function handleFoldsChange(value: string) {
    setFoldsText(value);
    clearResult();
  }

  function toggleDrop(column: string) {
    setDroppedColumns((current) =>
      current.includes(column) ? current.filter((c) => c !== column) : [...current, column],
    );
  }

  async function handleRun() {
    if (!dataset || target === "") return;
    setRunning(true);
    setAuditError(null);
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const result = audit(dataset, {
        target,
        splitColumn: splitChoice === "" ? null : splitChoice,
        seed: Number.parseInt(seedText, 10),
        folds: Number.parseInt(foldsText, 10),
      });
      setReport(result);
      const suggested = new Set<string>();
      for (const finding of result.findings) {
        for (const column of finding.dropColumns) suggested.add(column);
      }
      setDroppedColumns(Array.from(suggested));
    } catch (error) {
      setReport(null);
      if (error instanceof AuditError) setAuditError(error.message);
      else if (error instanceof Error) setAuditError(error.message);
      else setAuditError("Unexpected audit error.");
    } finally {
      setRunning(false);
    }
  }

  function handleExportJson() {
    if (!report || !dataset) return;
    downloadFile(
      `${baseName(sourceName)}.leaklens-report.json`,
      serializeReport(report),
      "application/json",
    );
  }

  function handleExportCsv() {
    if (!dataset || !report) return;
    const csv = buildCleanedCsv(dataset, {
      dropColumns: droppedColumns,
      dedupeRows: dedupe,
      protect: [report.dataset.target],
    });
    downloadFile(`${baseName(sourceName)}.cleaned.csv`, csv, "text/csv");
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true">
              ◐
            </span>
            <h1 className="brand">LeakLens</h1>
            <span className="brand-tag">ML data-leakage auditor</span>
          </div>
          <p className="tagline">Is your 99% accuracy too good to be true?</p>
          <p className="privacy">
            Runs entirely in your browser — nothing is uploaded. Deterministic seed, no network
            calls.
          </p>
          <p className="header-nav">
            <a className="header-link" href="#methodology">
              Read the methodology ↓
            </a>{" "}
            ·{" "}
            <a className="header-link" href="#comparison">
              How it compares ↓
            </a>
          </p>
        </div>
      </header>

      <main className="main">
        <section className="card" aria-labelledby="pick-heading">
          <h2 id="pick-heading">1 · Pick a labelled CSV</h2>
          <Dropzone onLoad={handleLoad} />
          <SamplePicker onLoad={handleLoad} disabled={running} />
          {loadError && (
            <p role="alert" className="error" data-testid="load-error">
              {loadError}
            </p>
          )}
          {dataset && (
            <p className="dataset-info" data-testid="dataset-info">
              Loaded <strong>{dataset.name}</strong> — {dataset.rows.length} rows ×{" "}
              {dataset.header.length} columns. Columns: {dataset.header.join(", ")}.
            </p>
          )}
        </section>

        {dataset && (
          <section className="card" aria-labelledby="map-heading">
            <h2 id="map-heading">2 · Map the target and run</h2>
            <ColumnMapping
              dataset={dataset}
              target={target}
              splitChoice={splitChoice}
              seedText={seedText}
              foldsText={foldsText}
              running={running}
              onTargetChange={handleTargetChange}
              onSplitChange={handleSplitChange}
              onSeedChange={handleSeedChange}
              onFoldsChange={handleFoldsChange}
              onRun={() => void handleRun()}
            />
            {auditError && (
              <p role="alert" className="error" data-testid="audit-error">
                {auditError}
              </p>
            )}
          </section>
        )}

        {running && (
          <p role="status" className="running" data-testid="running">
            Running deterministic audit — cross-validation, single-feature scan and ablation…
          </p>
        )}

        {report && (
          <>
            <VerdictBanner report={report} />
            <SummaryCards report={report} />
            <FindingsList
              findings={report.findings}
              droppedColumns={droppedColumns}
              onToggleDrop={toggleDrop}
            />
            <AblationChart
              ablations={report.ablations}
              baselineAccuracy={report.summary.baselineAccuracy}
            />
            <ExportBar
              droppedColumns={droppedColumns}
              dedupe={dedupe}
              onDedupeChange={setDedupe}
              onExportJson={handleExportJson}
              onExportCsv={handleExportCsv}
            />
          </>
        )}

        <Methodology />

        <Comparison />
      </main>

      <footer className="footer">
        <p>
          LeakLens reports evidence, not proof: ablation and shortcut flags say &ldquo;investigate
          this before trusting the score&rdquo;. Classification targets only · results are
          deterministic for a fixed CSV, target, seed and fold count.
        </p>
      </footer>
    </div>
  );
}
