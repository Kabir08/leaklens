import { describe, expect, it } from "vitest";
import {
  inferColumns,
  loadDataset,
  parseCsvText,
  parseNumericCell,
} from "../../src/engine/csv";
import {
  DUPLICATE_ROWS_CSV,
  EMPTY_CSV,
  HEADER_ONLY_CSV,
  QUOTED_MISSING_CSV,
  RAGGED_CSV,
} from "../fixtures/smallFixtures";

describe("parseCsvText", () => {
  it("parses quoted commas, escaped quotes, CRLF and a leading BOM", () => {
    const result = parseCsvText(QUOTED_MISSING_CSV);
    expect(result.errors).toEqual([]);
    expect(result.header).toEqual(["name", "city", "score", "label"]);
    expect(result.rows).toEqual([
      ["a, b", 'New "York"', "1.5", "yes"],
      ["c", "d", "", "no"],
      ["e, f", "NA", "2.5", "yes"],
      ["g", "h", "3.5", "no"],
    ]);
  });

  it("auto-renames duplicate and empty headers", () => {
    const result = parseCsvText("a,,a,a_2\n1,2,3,4\n");
    expect(result.errors).toEqual([]);
    expect(result.header).toEqual(["a", "col_2", "a_2", "a_2_2"]);
  });

  it("reports ragged rows with the row number", () => {
    const result = parseCsvText(RAGGED_CSV);
    expect(result.rows).toEqual([]);
    expect(result.errors.join(" ")).toContain("Row 2: expected 3 columns, found 2.");
  });

  it("rejects empty and header-only input", () => {
    expect(parseCsvText(EMPTY_CSV).errors.length).toBeGreaterThan(0);
    expect(parseCsvText(HEADER_ONLY_CSV).errors.join(" ")).toContain("no data rows");
  });

  it("ignores blank lines", () => {
    const result = parseCsvText("a,b\n1,2\n\n3,4\n\n");
    expect(result.errors).toEqual([]);
    expect(result.rows).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
  });
});

describe("inferColumns and loadDataset", () => {
  it("infers numeric and categorical columns and counts missing cells", () => {
    const parsed = parseCsvText(QUOTED_MISSING_CSV);
    const columns = inferColumns(parsed.header, parsed.rows);
    expect(columns.map((c) => [c.name, c.type])).toEqual([
      ["name", "categorical"],
      ["city", "categorical"],
      ["score", "numeric"],
      ["label", "categorical"],
    ]);
    expect(columns[2].missing).toBe(1);
    expect(columns[2].distinct).toBe(3);
  });

  it("parses numeric cells with missing tokens", () => {
    expect(parseNumericCell(" 1.5 ")).toBe(1.5);
    expect(Number.isNaN(parseNumericCell("NA"))).toBe(true);
    expect(Number.isNaN(parseNumericCell(""))).toBe(true);
    expect(Number.isNaN(parseNumericCell("abc"))).toBe(true);
  });

  it("loads a valid dataset and returns errors for invalid ones", () => {
    const ok = loadDataset("dup", DUPLICATE_ROWS_CSV);
    expect(ok.error).toBeUndefined();
    expect(ok.dataset?.rows.length).toBe(30);
    expect(ok.dataset?.columns[0].name).toBe("x");

    const bad = loadDataset("ragged", RAGGED_CSV);
    expect(bad.dataset).toBeUndefined();
    expect(bad.error).toContain("Row 2");
  });

  it("rejects datasets over the row cap", () => {
    const header = "x,label\n";
    const rows = "1,a\n".repeat(20001);
    const result = loadDataset("big", header + rows);
    expect(result.error).toContain("audit limit");
  });
});
