export function rowsToCsv(header: string[], rows: (string | number)[][]): string {
  const escape = (value: string | number) => {
    const s = String(value);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header.join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n") + "\n";
}

const uniqueRows: (string | number)[][] = [];
for (let i = 1; i <= 27; i++) {
  uniqueRows.push([i, (i * 7) % 11, i % 2 === 0 ? "a" : "b"]);
}
export const DUPLICATE_ROWS_CSV = rowsToCsv(
  ["x", "y", "label"],
  [...uniqueRows, uniqueRows[0], uniqueRows[1], uniqueRows[2]],
);

const dupFeatureRows: (string | number)[][] = [];
for (let i = 1; i <= 40; i++) {
  dupFeatureRows.push([i, i, (i * 3) % 7, i % 2 === 0 ? "yes" : "no"]);
}
export const DUPLICATE_FEATURE_CSV = rowsToCsv(["a", "a_copy", "b", "label"], dupFeatureRows);

const constantRows: (string | number)[][] = [];
for (let i = 1; i <= 40; i++) {
  constantRows.push([i, 7, i % 2 === 0 ? "yes" : "no"]);
}
export const CONSTANT_COLUMN_CSV = rowsToCsv(["x", "const_col", "label"], constantRows);

const idRows: (string | number)[][] = [];
for (let i = 1; i <= 40; i++) {
  idRows.push([`U${i}`, (i * 7) % 13, i % 2 === 0 ? "yes" : "no"]);
}
export const ID_LIKE_CSV = rowsToCsv(["user_id", "x", "label"], idRows);

const splitRows: (string | number)[][] = [];
for (let i = 1; i <= 20; i++) {
  splitRows.push(["train", i % 2, i % 5, i % 2 === 0 ? "yes" : "no"]);
}
for (let i = 21; i <= 30; i++) {
  splitRows.push(["test", i % 2, i % 5, i % 2 === 0 ? "yes" : "no"]);
}
export const TRAIN_TEST_LEAK_CSV = rowsToCsv(["split", "f1", "f2", "label"], splitRows);

const imbalanceRows: (string | number)[][] = [];
for (let i = 0; i < 100; i++) {
  imbalanceRows.push([(i * 37) % 101, i < 10 ? "rare" : "common"]);
}
export const IMBALANCE_CSV = rowsToCsv(["x", "label"], imbalanceRows);

const tinyRows: (string | number)[][] = [];
for (let i = 1; i <= 10; i++) {
  tinyRows.push([i * 1.5, i % 2 === 0 ? "yes" : "no"]);
}
export const TINY_CSV = rowsToCsv(["x", "label"], tinyRows);

const continuousRows: (string | number)[][] = [];
for (let i = 1; i <= 40; i++) {
  continuousRows.push([i * 1.25, i * 2.5 + 100.25]);
}
export const CONTINUOUS_TARGET_CSV = rowsToCsv(["x", "price"], continuousRows);

const binaryRows: (string | number)[][] = [];
for (let i = 0; i < 80; i++) {
  const x = i % 40;
  binaryRows.push([x, x < 20 ? "1" : "0"]);
}
export const BINARY_NUMERIC_TARGET_CSV = rowsToCsv(["x", "outcome"], binaryRows);

export const QUOTED_MISSING_CSV = [
  "",
  'name,city,score,label',
  '"a, b","New ""York""",1.5,yes',
  "c,d,,no",
  '"e, f",NA,2.5,yes',
  "g,h,3.5,no",
  "",
].join("\r\n");

export const RAGGED_CSV = "a,b,c\n1,2,3\n4,5\n6,7,8\n";
export const EMPTY_CSV = "";
export const HEADER_ONLY_CSV = "a,b,c\n";
