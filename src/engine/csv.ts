import { THRESHOLDS } from "./thresholds";
import type { ColumnInfo, ColumnType, Dataset } from "./types";

export interface CsvParseResult {
  header: string[];
  rows: string[][];
  errors: string[];
}

const MISSING_TOKENS = new Set(["", "na", "n/a", "null", "nan", "none"]);

export function isMissingCell(cell: string): boolean {
  return MISSING_TOKENS.has(cell.trim().toLowerCase());
}

export function parseNumericCell(cell: string): number {
  const trimmed = cell.trim();
  if (trimmed === "" || MISSING_TOKENS.has(trimmed.toLowerCase())) return NaN;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : NaN;
}

function finalizeHeader(rawHeader: string[]): string[] {
  const used = new Set<string>();
  return rawHeader.map((raw, idx) => {
    let base = raw.trim();
    if (base === "") base = `col_${idx + 1}`;
    let name = base;
    let suffix = 2;
    while (used.has(name)) {
      name = `${base}_${suffix}`;
      suffix++;
    }
    used.add(name);
    return name;
  });
}

export function parseCsvText(input: string): CsvParseResult {
  const errors: string[] = [];
  let text = input;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  const records: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  let quotedFieldStarted = false;
  let i = 0;
  const n = text.length;

  const pushRecord = () => {
    row.push(field);
    field = "";
    // Ignore completely blank lines.
    if (!(row.length === 1 && row[0].trim() === "")) {
      records.push(row);
    }
    row = [];
    quotedFieldStarted = false;
  };

  while (i < n) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && field.length === 0 && !quotedFieldStarted) {
      inQuotes = true;
      quotedFieldStarted = true;
      i++;
      continue;
    }
    if (ch === ",") {
      row.push(field);
      field = "";
      quotedFieldStarted = false;
      i++;
      continue;
    }
    if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      i++;
      pushRecord();
      continue;
    }
    if (ch === "\n") {
      i++;
      pushRecord();
      continue;
    }
    field += ch;
    i++;
  }

  if (inQuotes) {
    errors.push("Unterminated quoted field.");
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (!(row.length === 1 && row[0].trim() === "")) {
      records.push(row);
    }
  }

  if (records.length === 0) {
    errors.push("CSV is empty: no header row found.");
    return { header: [], rows: [], errors };
  }

  const header = finalizeHeader(records[0]);
  if (header.length === 0) {
    errors.push("CSV header row is empty.");
    return { header, rows: [], errors };
  }

  const rows: string[][] = [];
  for (let r = 1; r < records.length; r++) {
    const record = records[r];
    if (record.length !== header.length) {
      if (errors.length < 5) {
        errors.push(
          `Row ${r}: expected ${header.length} columns, found ${record.length}.`,
        );
      }
      continue;
    }
    rows.push(record);
  }

  if (errors.length > 0) {
    return { header, rows: [], errors };
  }
  if (rows.length === 0) {
    errors.push("CSV has a header but no data rows.");
    return { header, rows: [], errors };
  }

  return { header, rows, errors };
}

export function inferColumns(header: string[], rows: string[][]): ColumnInfo[] {
  return header.map((name, index) => {
    let missing = 0;
    let nonMissing = 0;
    let allNumeric = true;
    const distinct = new Set<string>();
    for (const row of rows) {
      const cell = row[index] ?? "";
      if (isMissingCell(cell)) {
        missing++;
        continue;
      }
      nonMissing++;
      const trimmed = cell.trim();
      distinct.add(trimmed);
      if (allNumeric && Number.isNaN(parseNumericCell(cell))) {
        allNumeric = false;
      }
    }
    const type: ColumnType = nonMissing > 0 && allNumeric ? "numeric" : "categorical";
    return { index, name, type, missing, distinct: distinct.size };
  });
}

export interface LoadResult {
  dataset?: Dataset;
  error?: string;
}

export function loadDataset(name: string, csvText: string): LoadResult {
  const bytes = new TextEncoder().encode(csvText).length;
  if (bytes > THRESHOLDS.maxFileBytes) {
    return {
      error: `File is ${(bytes / (1024 * 1024)).toFixed(1)} MB; the audit limit is ${THRESHOLDS.maxFileBytes / (1024 * 1024)} MB.`,
    };
  }
  const parsed = parseCsvText(csvText);
  if (parsed.errors.length > 0) {
    return { error: parsed.errors.slice(0, 5).join(" ") };
  }
  const { header, rows } = parsed;
  if (header.length > THRESHOLDS.maxColumns) {
    return {
      error: `Dataset has ${header.length} columns; the audit limit is ${THRESHOLDS.maxColumns}.`,
    };
  }
  if (rows.length > THRESHOLDS.maxRows) {
    return {
      error: `Dataset has ${rows.length} rows; the audit limit is ${THRESHOLDS.maxRows}.`,
    };
  }
  const columns = inferColumns(header, rows);
  return { dataset: { name, header, rows, columns } };
}

export function targetValues(dataset: Dataset, target: string): { values: string[]; missingRows: number } {
  const info = dataset.columns.find((c) => c.name === target);
  if (!info) return { values: [], missingRows: dataset.rows.length };
  const values: string[] = [];
  let missingRows = 0;
  for (const row of dataset.rows) {
    const cell = row[info.index];
    if (isMissingCell(cell)) {
      missingRows++;
      continue;
    }
    values.push(cell.trim());
  }
  return { values, missingRows };
}
