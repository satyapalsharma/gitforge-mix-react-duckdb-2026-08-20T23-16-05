/**
 * Utility functions for extracting, replacing, and validating
 * SQL query parameters expressed as `{{param_name}}` tokens.
 */

/** Matches `{{param_name}}` tokens inside a SQL string. */
const PARAM_PATTERN = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

/**
 * Finds all occurrences of `{{param_name}}` in the given SQL string and
 * returns the unique parameter names in order of first appearance.
 *
 * @param sql - The SQL query string to inspect.
 * @returns An array of unique parameter names, preserving first-appearance order.
 */
export function extractParameters(sql: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  let match: RegExpExecArray | null;
  // Reset lastIndex in case the regex is reused elsewhere.
  PARAM_PATTERN.lastIndex = 0;
  while ((match = PARAM_PATTERN.exec(sql)) !== null) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      result.push(name);
    }
  }

  return result;
}

/**
 * Escapes a string value for safe inclusion in a SQL query by wrapping it
 * in single quotes and escaping any embedded single quotes by doubling them.
 *
 * @param value - The raw string value to escape.
 * @returns The escaped value, wrapped in single quotes.
 */
function escapeSqlString(value: string): string {
  const escaped = value.replace(/'/g, "''");
  return `'${escaped}'`;
}

/**
 * Replaces every `{{param_name}}` token in the SQL string with the
 * corresponding value from `params`. Values are treated as strings and
 * are escaped (single-quoted with internal quotes doubled) to prevent
 * SQL injection.
 *
 * If a parameter referenced in the SQL is missing from `params`, the
 * token is left unchanged in the output.
 *
 * @param sql - The SQL query string containing `{{param_name}}` tokens.
 * @param params - A record mapping parameter names to their string values.
 * @returns The SQL string with all recognised tokens replaced.
 */
export function replaceParameters(sql: string, params: Record<string, string>): string {
  return sql.replace(PARAM_PATTERN, (_match, name) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) {
      return escapeSqlString(params[name]);
    }
    // Leave unknown tokens untouched so callers can detect missing params.
    return _match;
  });
}

/**
 * Validates that every required parameter listed in `parameters` is present
 * in `values` and is a non-empty string.
 *
 * @param parameters - The list of required parameter names.
 * @param values - The provided parameter values.
 * @returns An object indicating validity and any error messages.
 */
export function validateParameters(
  parameters: string[],
  values: Record<string, string>,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const name of parameters) {
    if (!Object.prototype.hasOwnProperty.call(values, name)) {
      errors.push(`Missing required parameter: ${name}`);
    } else if (values[name].trim() === "") {
      errors.push(`Parameter must not be empty: ${name}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
