import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const figures = resolve(here, "../docs/figures");

function parseCsv(path) {
  const lines = readFileSync(path, "utf8").trim().split(/\r?\n/);
  const header = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const cells = line.split(",");
    return Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ""]));
  });
}

function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const COLORS = { Y: "#1b7f4b", P: "#b7791f", N: "#b23b3b", "N/A": "#6b7280" };
const FILLS = { Y: "#dcf3e5", P: "#fbf0d9", N: "#fbe0e0", "N/A": "#eef0f3" };

const matrix = parseCsv(resolve(figures, "comparison-matrix.csv"));
const columns = [
  ["browser_zero_install", "Runs in browser,\nzero install"],
  ["probe_model_cv", "Built-in probe\nmodel + CV"],
  ["single_feature_shortcut", "Single-feature\nshortcut test"],
  ["ablation_with_ci", "Ablation with\n95% CI"],
  ["exact_duplicates", "Exact\nduplicates"],
  ["near_duplicates", "Near\nduplicates"],
  ["id_or_split_overlap", "ID / train-test\noverlap"],
  ["label_issue_detection", "Label issue\ndetection"],
  ["clean_control_gate", "Clean-control\nacceptance gate"],
  ["tabular_classification", "Tabular\nclassification"],
  ["offline_runtime", "Local / offline\nruntime"],
  ["multi_class_gt2", "More than 2\nclasses"],
];
const labelWidth = 210;
const cellWidth = 92;
const rowHeight = 42;
const headerHeight = 70;
const titleHeight = 58;
const width = labelWidth + columns.length * cellWidth + 24;
const height = titleHeight + headerHeight + matrix.length * rowHeight + 62;

const cells = [];
matrix.forEach((row, rowIndex) => {
  const y = titleHeight + headerHeight + rowIndex * rowHeight;
  cells.push(
    `<text x="14" y="${y + 26}" font-size="13" font-weight="600" fill="#111827">${escapeXml(row.solution)}</text>`,
    `<text x="${labelWidth - 8}" y="${y + 26}" font-size="10" fill="#6b7280" text-anchor="end">${escapeXml(row.source_id)}</text>`,
  );
  columns.forEach(([key], colIndex) => {
    const value = row[key];
    const colorKey = value === "N/A" ? "N/A" : value;
    const x = labelWidth + colIndex * cellWidth;
    cells.push(
      `<rect x="${x + 3}" y="${y + 5}" width="${cellWidth - 6}" height="${rowHeight - 10}" rx="6" fill="${FILLS[colorKey] ?? "#ffffff"}" stroke="#e5e7eb"/>`,
      `<text x="${x + cellWidth / 2}" y="${y + 27}" font-size="12" font-weight="700" fill="${COLORS[colorKey] ?? "#111827"}" text-anchor="middle">${escapeXml(value)}</text>`,
    );
  });
});

const headers = columns.map(([, label], colIndex) => {
  const x = labelWidth + colIndex * cellWidth + cellWidth / 2;
  const lines = label.split("\n");
  return lines
    .map(
      (line, lineIndex) =>
        `<text x="${x}" y="${titleHeight + 28 + lineIndex * 14}" font-size="10.5" font-weight="600" fill="#374151" text-anchor="middle">${escapeXml(line)}</text>`,
    )
    .join("");
});

const legendY = titleHeight + headerHeight + matrix.length * rowHeight + 22;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, Segoe UI, Helvetica, Arial, sans-serif">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <text x="14" y="24" font-size="16" font-weight="700" fill="#111827">Figure F1. Capability matrix: LeakLens vs reviewed tools (accessed 2026-12-18)</text>
  <text x="14" y="43" font-size="11" fill="#4b5563">Analyst-scored qualitative matrix from sources C1–C7, L1. Y = documented in reviewed source; P = partial/related; N = not documented; N/A = domain does not apply.</text>
  <rect x="14" y="${titleHeight - 6}" width="${width - 28}" height="1" fill="#e5e7eb"/>
  ${headers.join("")}
  ${cells.join("")}
  <text x="14" y="${legendY}" font-size="11" fill="#4b5563">Y = documented (own project docs/code) · P = partial or adjacent capability · N = not documented in sources reviewed on 2026-12-18 · N/A = not applicable.</text>
  <text x="14" y="${legendY + 17}" font-size="11" fill="#4b5563">Sources: C1 Cleanlab, C2 Deepchecks, C3 Great Expectations, C4 TSAuditor, C5 DataCourt, C6 AutoMLQuantILDetect, C7 Hash_and_search, L1 LeakLens tests. Full URLs in docs/comparison.md.</text>
</svg>
`;
writeFileSync(resolve(figures, "comparison-matrix.svg"), svg);

const evidence = parseCsv(resolve(figures, "leaklens-evidence.csv"));
const evWidth = 820;
const evHeight = 430;
const margin = { top: 76, right: 30, bottom: 92, left: 64 };
const plotWidth = evWidth - margin.left - margin.right;
const plotHeight = evHeight - margin.top - margin.bottom;
const maxValue = 100;
const barGap = 18;
const barWidth = (plotWidth - barGap * (evidence.length - 1)) / evidence.length;
const palette = ["#b23b3b", "#1b7f4b", "#6b7280", "#2563eb", "#93a3b8"];

const bars = evidence.map((row, index) => {
  const value = Number(row.value_rounded);
  const x = margin.left + index * (barWidth + barGap);
  const barHeight = (value / maxValue) * plotHeight;
  const y = margin.top + plotHeight - barHeight;
  const labelLines = row.label.split(" — ");
  return `<g>
    <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="${palette[index % palette.length]}"/>
    <text x="${x + barWidth / 2}" y="${y - 8}" font-size="13" font-weight="700" fill="#111827" text-anchor="middle">${escapeXml(row.value_rounded)}%</text>
    <text x="${x + barWidth / 2}" y="${margin.top + plotHeight + 18}" font-size="10.5" fill="#374151" text-anchor="middle">${escapeXml(labelLines[0])}</text>
    <text x="${x + barWidth / 2}" y="${margin.top + plotHeight + 32}" font-size="10.5" fill="#374151" text-anchor="middle">${escapeXml(labelLines[1] ?? "")}</text>
  </g>`;
});

const gridlines = [0, 25, 50, 75, 100]
  .map((tick) => {
    const y = margin.top + plotHeight - (tick / maxValue) * plotHeight;
    return `<line x1="${margin.left}" y1="${y}" x2="${margin.left + plotWidth}" y2="${y}" stroke="#e5e7eb"/>
      <text x="${margin.left - 10}" y="${y + 4}" font-size="11" fill="#6b7280" text-anchor="end">${tick}%</text>`;
  })
  .join("");

const evSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${evWidth}" height="${evHeight}" viewBox="0 0 ${evWidth} ${evHeight}" font-family="Inter, Segoe UI, Helvetica, Arial, sans-serif">
  <rect width="${evWidth}" height="${evHeight}" fill="#ffffff"/>
  <text x="20" y="26" font-size="16" font-weight="700" fill="#111827">Figure F2. LeakLens measured fixture evidence (seed 42, 5-fold stratified CV)</text>
  <text x="20" y="45" font-size="11.5" fill="#4b5563">Measured by tests/fixtures.test.ts on synthetic fixtures. Ablation: removing batch_code drops 99.5% → 70.6%</text>
  <text x="20" y="60" font-size="11.5" fill="#4b5563">(−28.9 pp; paired bootstrap 95% CI +25.3 to +32.6 pp). Clean control: 0 high/medium findings at the same thresholds.</text>
  ${gridlines}
  <line x1="${margin.left}" y1="${margin.top + plotHeight}" x2="${margin.left + plotWidth}" y2="${margin.top + plotHeight}" stroke="#9ca3af"/>
  ${bars.join("")}
  <text x="20" y="${evHeight - 14}" font-size="10.5" fill="#6b7280">Source: L1 — LeakLens tests/fixtures.test.ts, planted-leak.csv (636 rows) and clean-control.csv (600 rows). Data: docs/figures/leaklens-evidence.csv.</text>
</svg>
`;
writeFileSync(resolve(figures, "leaklens-evidence.svg"), evSvg);

console.log(`Wrote comparison-matrix.svg (${matrix.length} solutions) and leaklens-evidence.svg (${evidence.length} bars)`);
