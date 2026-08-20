import { describe, it, expect } from "vitest";
import { extractParameters, replaceParameters, validateParameters } from "./queryParameters";

describe("extractParameters", () => {
  it("returns an empty array when no parameters are present", () => {
    expect(extractParameters("SELECT 1")).toEqual([]);
  });

  it("extracts a single parameter", () => {
    expect(extractParameters("SELECT * FROM users WHERE id = {{id}}")).toEqual(["id"]);
  });

  it("extracts multiple parameters in order of appearance", () => {
    const sql = "SELECT * FROM users WHERE name = {{name}} AND age > {{age}}";
    expect(extractParameters(sql)).toEqual(["name", "age"]);
  });

  it("returns unique names preserving first-appearance order", () => {
    const sql = "SELECT * FROM t WHERE a = {{x}} AND b = {{y}} AND c = {{x}}";
    expect(extractParameters(sql)).toEqual(["x", "y"]);
  });

  it("ignores whitespace inside the braces", () => {
    expect(extractParameters("SELECT * FROM t WHERE id = {{  id  }}")).toEqual(["id"]);
  });

  it("ignores invalid token names", () => {
    expect(extractParameters("SELECT * FROM t WHERE id = {{123}}")).toEqual([]);
  });
});

describe("replaceParameters", () => {
  it("replaces a single parameter with its escaped value", () => {
    const sql = "SELECT * FROM users WHERE name = {{name}}";
    expect(replaceParameters(sql, { name: "Alice" })).toBe("SELECT * FROM users WHERE name = 'Alice'");
  });

  it("escapes single quotes by doubling them", () => {
    const sql = "SELECT * FROM users WHERE name = {{name}}";
    expect(replaceParameters(sql, { name: "O'Reilly" })).toBe("SELECT * FROM users WHERE name = 'O''Reilly'");
  });

  it("replaces multiple parameters", () => {
    const sql = "SELECT * FROM t WHERE a = {{x}} AND b = {{y}}";
    expect(replaceParameters(sql, { x: "1", y: "2" })).toBe("SELECT * FROM t WHERE a = '1' AND b = '2'");
  });

  it("leaves unknown tokens unchanged", () => {
    const sql = "SELECT * FROM t WHERE id = {{id}}";
    expect(replaceParameters(sql, { name: "Alice" })).toBe("SELECT * FROM t WHERE id = {{id}}");
  });

  it("handles an empty params object", () => {
    const sql = "SELECT * FROM t WHERE id = {{id}}";
    expect(replaceParameters(sql, {})).toBe("SELECT * FROM t WHERE id = {{id}}");
  });
});

describe("validateParameters", () => {
  it("returns valid when all required parameters are present and non-empty", () => {
    const result = validateParameters(["name", "age"], { name: "Alice", age: "30" });
    expect(result).toEqual({ valid: true, errors: [] });
  });

  it("reports missing parameters", () => {
    const result = validateParameters(["name", "age"], { name: "Alice" });
    expect(result).toEqual({
      valid: false,
      errors: ["Missing required parameter: age"],
    });
  });

  it("reports empty-string parameters", () => {
    const result = validateParameters(["name"], { name: "" });
    expect(result).toEqual({
      valid: false,
      errors: ["Parameter must not be empty: name"],
    });
  });

  it("reports whitespace-only parameters as empty", () => {
    const result = validateParameters(["name"], { name: "   " });
    expect(result).toEqual({
      valid: false,
      errors: ["Parameter must not be empty: name"],
    });
  });

  it("reports multiple errors together", () => {
    const result = validateParameters(["a", "b", "c"], { a: "1", c: "" });
    expect(result).toEqual({
      valid: false,
      errors: ["Missing required parameter: b", "Parameter must not be empty: c"],
    });
  });

  it("returns valid for an empty parameter list", () => {
    const result = validateParameters([], { name: "Alice" });
    expect(result).toEqual({ valid: true, errors: [] });
  });
});
