/**
 * Utility functions for SQL query parameterization.
 * Replaces {{param}} placeholders with actual values and detects missing parameters.
 */

export function replaceParameters(
  sql: string,
  parameters: Record<string, unknown>
): string {
  if (!parameters || Object.keys(parameters).length === 0) {
    return sql;
  }

  return sql.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    if (key in parameters) {
      const value = parameters[key];

      if (value === null || value === undefined) {
        return 'NULL';
      }

      if (typeof value === 'number') {
        return String(value);
      }

      if (typeof value === 'boolean') {
        return value ? 'TRUE' : 'FALSE';
      }

      if (typeof value === 'string') {
        // Escape single quotes by doubling them to prevent SQL injection
        const escaped = value.replace(/'/g, "''");
        return `'${escaped}'`;
      }

      if (Array.isArray(value)) {
        // Handle arrays as comma-separated lists for IN clauses
        const escapedItems = value.map((item) => {
          if (typeof item === 'string') {
            return `'${item.replace(/'/g, "''")}'`;
          }
          if (item === null || item === undefined) {
            return 'NULL';
          }
          return String(item);
        });
        return `(${escapedItems.join(', ')})`;
      }

      // Fallback: convert to string and escape
      const stringValue = String(value);
      const escaped = stringValue.replace(/'/g, "''");
      return `'${escaped}'`;
    }

    // Parameter not found, keep placeholder for missing parameter detection
    return match;
  });
}

export function findMissingParameters(sql: string): string[] {
  const matches = sql.match(/\{\{(\w+)\}\}/g);
  if (!matches) {
    return [];
  }

  return matches.map((match) => match.slice(2, -2));
}
