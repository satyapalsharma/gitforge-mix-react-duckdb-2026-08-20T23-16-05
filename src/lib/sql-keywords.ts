export const SQL_KEYWORDS: string[] = [
  "SELECT",
  "FROM",
  "WHERE",
  "JOIN",
  "INNER JOIN",
  "LEFT JOIN",
  "RIGHT JOIN",
  "FULL JOIN",
  "CROSS JOIN",
  "ON",
  "GROUP BY",
  "ORDER BY",
  "LIMIT",
  "OFFSET",
  "HAVING",
  "UNION",
  "UNION ALL",
  "INSERT INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE TABLE",
  "DROP TABLE",
  "ALTER TABLE",
  "AND",
  "OR",
  "NOT",
  "IN",
  "BETWEEN",
  "LIKE",
  "IS NULL",
  "IS NOT NULL",
  "AS",
  "DISTINCT",
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "ASC",
  "DESC",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "EXISTS",
  "PRIMARY KEY",
  "FOREIGN KEY",
  "REFERENCES",
  "UNIQUE",
  "CHECK",
  "DEFAULT",
  "TABLE",
  "INDEX",
  "INTO",
];

const TABLE_CONTEXT_KEYWORDS = new Set(["FROM", "JOIN"]);

function getTableContextKeywords(): string[] {
  return Array.from(TABLE_CONTEXT_KEYWORDS);
}

function isAfterTableContextKeyword(text: string, cursorPos: number): boolean {
  const textBeforeCursor = text.slice(0, cursorPos).toUpperCase();
  const contextKeywords = getTableContextKeywords();
  for (const keyword of contextKeywords) {
    const regex = new RegExp(`\\b${keyword}\\s+$`, "i");
    if (regex.test(textBeforeCursor)) {
      return true;
    }
  }
  return false;
}

function getCurrentWord(text: string, cursorPos: number): string {
  let start = cursorPos;
  while (start > 0 && /[\w]/.test(text[start - 1])) {
    start--;
  }
  return text.slice(start, cursorPos);
}

export function getAutocompleteSuggestions(
  text: string,
  cursorPos: number,
  tableNames: string[]
): string[] {
  const word = getCurrentWord(text, cursorPos);

  if (word.length < 2) {
    return [];
  }

  const lowerWord = word.toLowerCase();

  if (isAfterTableContextKeyword(text, cursorPos)) {
    return tableNames.filter((name) => name.toLowerCase().includes(lowerWord));
  }

  return SQL_KEYWORDS.filter((kw) => kw.toLowerCase().includes(lowerWord));
}

export async function fetchTableNames(): Promise<string[]> {
  try {
    const { getDatabase } = await import("@/config/database");
    const db = getDatabase();

    try {
      const stmt = db.prepare("SELECT table_name FROM information_schema.tables WHERE table_schema = 'main'");
      const rows: string[] = [];
      const columns = stmt.getColumnNames();
      while (stmt.fetch()) {
        const tableName = stmt.getColumnValue(columns[0]);
        if (typeof tableName === "string") {
          rows.push(tableName);
        }
      }
      stmt.close();
      if (rows.length > 0) {
        return rows;
      }
    } catch {
      // Fallback to SHOW TABLES
    }

    try {
      const stmt = db.prepare("SHOW TABLES");
      const rows: string[] = [];
      const columns = stmt.getColumnNames();
      while (stmt.fetch()) {
        const tableName = stmt.getColumnValue(columns[0]);
        if (typeof tableName === "string") {
          rows.push(tableName);
        }
      }
      stmt.close();
      return rows;
    } catch {
      return [];
    }
  } catch {
    return [];
  }
}

export function getInsertionText(selectedSuggestion: string, currentWord: string): string {
  const upper = selectedSuggestion.toUpperCase();
  const needsSpaceBefore = currentWord === "" || /\s$/.test(currentWord);
  const needsSpaceAfter = ![
    "ON",
    "AND",
    "OR",
    "AS",
    "SET",
    "IS",
    "INTO",
    "TABLE",
    "BY",
    "FROM",
    "JOIN",
    "WHERE",
    "HAVING",
    "LIMIT",
    "OFFSET",
    "ORDER",
    "GROUP",
  ].includes(upper);

  let replacement = selectedSuggestion;
  if (!needsSpaceBefore && currentWord.length > 0) {
    replacement = " " + replacement;
  }
  if (needsSpaceAfter) {
    replacement = replacement + " ";
  }

  return replacement;
}
