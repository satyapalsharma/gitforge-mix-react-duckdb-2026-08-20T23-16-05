import { describe, it, expect } from "vitest";
import { transformQueryResultToChartData } from "./chartData";

describe("transformQueryResultToChartData", () => {
  it("(1) returns correct chart data for valid numeric and label columns", () => {
    const rows = [
      { category: "A", sales: 100 },
      { category: "B", sales: 200 },
      { category: "C", sales: 300 },
    ];

    const result = transformQueryResultToChartData(rows, "sales", "category");

    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ label: "A", value: 100 });
    expect(result[1]).toEqual({ label: "B", value: 200 });
    expect(result[2]).toEqual({ label: "C", value: 300 });
  });

  it("(2) skips rows with non-numeric values in the numeric column", () => {
    const rows = [
      { category: "A", sales: 100 },
      { category: "B", sales: "not-a-number" },
      { category: "C", sales: 300 },
      { category: "D", sales: null },
      { category: "E", sales: undefined },
    ];

    const result = transformQueryResultToChartData(rows, "sales", "category");

    // Number(null) === 0, so row D is included; "not-a-number" and undefined become NaN and are skipped
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ label: "A", value: 100 });
    expect(result[1]).toEqual({ label: "C", value: 300 });
    expect(result[2]).toEqual({ label: "D", value: 0 });
  });

  it("(3) returns an empty array when columns are missing from all rows", () => {
    const rows = [
      { other: "x", value: 1 },
      { other: "y", value: 2 },
    ];

    const result = transformQueryResultToChartData(rows, "sales", "category");

    expect(result).toEqual([]);
  });

  it("(3) returns an empty array when rows are empty", () => {
    const result = transformQueryResultToChartData([], "sales", "category");
    expect(result).toEqual([]);
  });
});
