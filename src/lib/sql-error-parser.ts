export interface SqlErrorPosition {
  line: number;
  column: number;
  /** 0-based character offset in the SQL string */
  offset: number;
}

export interface SqlError {
  message: string;
  raw: string;
  position?: SqlErrorPosition;
}

/**
 * Parse a DuckDB error message to extract line and column information.
 *
 * DuckDB error formats we handle:
 *  - "Parser Error: syntax error at or near \"SELEC\" (LINE 1, COL 5)"
 *  - "Binder Error: Column not found: xyz"
 *  - "Catalog Error: Table with name xyz does not exist"
 *  - "syntax error at or near \"FROM\" at line 2 near position 10"
 *  - "Parser Error: syntax error at or near \"SELEC\" at line 1, column 5"
 *  - "Error: Parser Error: syntax error at or near \"SELEC\""
 *
 * If line/column cannot be determined, only the message is returned.
 */
export function parseSqlError(rawError: string): SqlError {
  const trimmed = rawError.trim();

  // Remove leading "Error: " prefix if present
  let message = trimmed.replace(/^Error:\s*/, "");

  // Try to extract line and column
  let line: number | undefined;
  let column: number | undefined;
  let offset: number | undefined;

  // Pattern 1: (LINE X, COL Y) or (LINE X, COLUMN Y)
  const lineColParenMatch = message.match(/\(\s*LINE\s+(\d+)\s*,\s*COL(?:UMN)?\s+(\d+)\s*\)/i);
  if (lineColParenMatch) {
    line = parseInt(lineColParenMatch[1], 10);
    column = parseInt(lineColParenMatch[2], 10);
  }

  // Pattern 2: "at line X near position Y"
  const lineNearPosMatch = message.match(/at\s+line\s+(\d+)\s+near\s+position\s+(\d+)/i);
  if (!line && lineNearPosMatch) {
    line = parseInt(lineNearPosMatch[1], 10);
    offset = parseInt(lineNearPosMatch[2], 10);
  }

  // Pattern 3: "at line X, column Y"
  const lineColCommaMatch = message.match(/at\s+line\s+(\d+)\s*,\s*column\s+(\d+)/i);
  if (!line && lineColCommaMatch) {
    line = parseInt(lineColCommaMatch[1], 10);
    column = parseInt(lineColCommaMatch[2], 10);
  }

  // Pattern 4: "at line X" only
  const lineOnlyMatch = message.match(/at\s+line\s+(\d+)/i);
  if (!line && lineOnlyMatch) {
    line = parseInt(lineOnlyMatch[1], 10);
  }

  // If we have line and column, compute the 0-based character offset
  if (line !== undefined && column !== undefined) {
    const lines = message.split(/\r?\n/);
    // We need the ORIGINAL SQL to compute offset, but we only have the error message here.
    // The offset will be computed later when we have the SQL string.
    // For now, store line and column; offset will be derived in the component.
  }

  // Clean up the message: remove position info for a cleaner display
  const cleanMessage = message
    .replace(/\(\s*LINE\s+\d+\s*,\s*COL(?:UMN)?\s+\d+\s*\)/gi, "")
    .replace(/\s+at\s+line\s+\d+\s*,?\s*column?\s*\d*/gi, "")
    .replace(/\s+at\s+line\s+\d+\s+near\s+position\s+\d+/gi, "")
    .replace(/\s+at\s+line\s+\d+/gi, "")
    .trim();

  const result: SqlError = {
    message: cleanMessage || message,
    raw: trimmed,
  };

  if (line !== undefined && column !== undefined) {
    result.position = { line, column, offset: 0 }; // offset computed later
  } else if (line !== undefined && offset !== undefined) {
    result.position = { line, column: offset, offset };
  }

  return result;
}

/**
 * Given a parsed SqlError with line/column and the original SQL string,
 * compute the 0-based character offset of the error position.
 */
export function computeErrorOffset(sql: string, line: number, column: number): number {
  const lines = sql.split(/\r?\n/);
  let offset = 0;
  for (let i = 0; i < line - 1 && i < lines.length; i++) {
    offset += lines[i].length + 1; // +1 for newline
  }
  // column in DuckDB is 1-based character position within the line
  offset += Math.max(0, column - 1);
  return Math.min(offset, sql.length);
}

/**
 * Given a parsed SqlError with line and the original SQL string,
 * compute the 0-based character offset from a 1-based character position.
 */
export function computeErrorOffsetFromPosition(
  sql: string,
  line: number,
  position: number
): number {
  const lines = sql.split(/\r?\n/);
  let offset = 0;
  for (let i = 0; i < line - 1 && i < lines.length; i++) {
    offset += lines[i].length + 1;
  }
  offset += Math.max(0, position - 1);
  return Math.min(offset, sql.length);
}
