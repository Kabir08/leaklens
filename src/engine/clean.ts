import type { Dataset } from "./types";

export interface CleanOptions {
  dropColumns: string[];
  dedupeRows: boolean;
  protect?: string[];
}

function encodeCell(cell: string): string {
  if (/[",\r\n]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

export function buildCleanedCsv(dataset: Dataset, options: CleanOptions): string {
  const protectedColumns = new Set(options.protect ?? []);
  const drop = new Set(
    options.dropColumns.filter((name) => !protectedColumns.has(name)).filter((name) => dataset.header.includes(name)),
  );
  const keptIndices = dataset.header
    .map((_, idx) => idx)
    .filter((idx) => !drop.has(dataset.header[idx]));

  const lines: string[] = [];
  lines.push(keptIndices.map((idx) => encodeCell(dataset.header[idx])).join(","));
  const seen = new Set<string>();
  for (const row of dataset.rows) {
    const cells = keptIndices.map((idx) => row[idx]);
    if (options.dedupeRows) {
      const key = cells.join("\u0000");
      if (seen.has(key)) continue;
      seen.add(key);
    }
    lines.push(cells.map(encodeCell).join(","));
  }
  return lines.join("\n") + "\n";
}
