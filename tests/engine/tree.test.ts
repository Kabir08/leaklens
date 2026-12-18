import { describe, expect, it } from "vitest";
import {
  buildFeatureColumn,
  fitTree,
  predictTree,
  type FeatureColumn,
  type TreeNode,
} from "../../src/engine/tree";

function numericFeature(name: string, values: (number | string)[]): FeatureColumn {
  return buildFeatureColumn(name, "numeric", values.map(String));
}

function categoricalFeature(name: string, values: string[]): FeatureColumn {
  return buildFeatureColumn(name, "categorical", values);
}

function accuracy(tree: TreeNode, features: FeatureColumn[], y: string[]): number {
  let ok = 0;
  for (let i = 0; i < y.length; i++) {
    if (predictTree(tree, features, i) === y[i]) ok++;
  }
  return ok / y.length;
}

describe("decision tree", () => {
  it("splits a single numeric feature perfectly", () => {
    const x = numericFeature(
      "x",
      Array.from({ length: 20 }, (_, i) => i),
    );
    const y = Array.from({ length: 20 }, (_, i) => (i < 10 ? "low" : "high"));
    const tree = fitTree([x], y);
    expect(tree.kind).toBe("split");
    expect(accuracy(tree, [x], y)).toBe(1);
  });

  it("needs depth 2 when the signal is conditional on a first split", () => {
    const rows: { a: number; b: number; y: string }[] = [
      { a: 0, b: 0, y: "neg" },
      { a: 0, b: 1, y: "neg" },
      { a: 1, b: 0, y: "neg" },
      { a: 1, b: 1, y: "pos" },
    ];
    const features = [
      numericFeature("a", rows.map((r) => r.a)),
      numericFeature("b", rows.map((r) => r.b)),
    ];
    const y = rows.map((r) => r.y);
    const shallow = fitTree(features, y, { maxDepth: 1 });
    expect(accuracy(shallow, features, y)).toBeLessThan(1);
    const deep = fitTree(features, y, { maxDepth: 2 });
    expect(accuracy(deep, features, y)).toBe(1);
  });

  it("does not split when the only feature carries no information gain", () => {
    const rows: { a: number; b: number; y: string }[] = [];
    for (const a of [0, 1]) {
      for (const b of [0, 1]) {
        rows.push({ a, b, y: a === b ? "same" : "different" });
      }
    }
    const features = [
      numericFeature("a", rows.map((r) => r.a)),
      numericFeature("b", rows.map((r) => r.b)),
    ];
    const y = rows.map((r) => r.y);
    const tree = fitTree(features, y, { maxDepth: 2 });
    expect(tree.kind).toBe("leaf");
  });

  it("handles categorical splits including a missing category", () => {
    const color = categoricalFeature("color", [
      "red",
      "red",
      "blue",
      "blue",
      "green",
      "green",
      "",
      "",
    ]);
    const y = ["apple", "apple", "sky", "sky", "grass", "grass", "sky", "sky"];
    const tree = fitTree([color], y);
    expect(accuracy(tree, [color], y)).toBe(1);
  });

  it("routes missing numeric values to the majority child", () => {
    const x = numericFeature("x", [1, 2, 3, 4, "NA", ""]);
    const y = ["A", "B", "B", "B", "B", "B"];
    const tree = fitTree([x], y);
    expect(tree.kind).toBe("split");
    expect(predictTree(tree, [x], 0)).toBe("A");
    expect(predictTree(tree, [x], 4)).toBe("B");
    expect(predictTree(tree, [x], 5)).toBe("B");
  });

  it("breaks majority-class ties lexicographically and is deterministic", () => {
    const x = numericFeature("x", [1, 1, 1, 1]);
    const y = ["b", "a", "b", "a"];
    const first = fitTree([x], y);
    const second = fitTree([x], y);
    expect(first).toEqual({ kind: "leaf", label: "a" });
    expect(second).toEqual(first);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it("handles a tree with no features as a majority leaf", () => {
    const y = ["yes", "no", "yes", "yes"];
    const tree = fitTree([], y);
    expect(tree.kind).toBe("leaf");
    expect(accuracy(tree, [], y)).toBe(0.75);
  });

  it("treats numeric missing values as NaN when building a feature", () => {
    const feature = numericFeature("x", [1.5, "NA", ""]);
    expect(feature.type).toBe("numeric");
    expect(feature.numeric?.[0]).toBe(1.5);
    expect(Number.isNaN(feature.numeric?.[1])).toBe(true);
    expect(Number.isNaN(feature.numeric?.[2])).toBe(true);
  });
});
