import { getDatabase } from "@/config/database";
import type { DatabaseTable, TableColumn } from "@/types/database";

const SCHEMA_CACHE_KEY = "sql_schema_cache";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CachedSchema {
  tables: DatabaseTable[];
  timestamp: number;
}

let schemaCache: CachedSchema | null = null;

export async function getSchemaTables(): Promise<DatabaseTable[]> {
  const now = Date.now();

  if (schemaCache && now - schemaCache.timestamp < CACHE_TTL_MS) {
    return schemaCache.tables;
  }

  try {
    const db = getDatabase();

    const tables = await new Promise<DatabaseTable[]>((resolve, reject) => {
      db.all(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
        (err: Error | null, rows: { name: string }[]) => {
          if (err) {
            reject(err);
            return;
          }
          resolve(
            rows.map((row) => ({
              name: row.name,
              columns: [],
            }))
          );
        }
      );
    });

    const tablesWithColumns = await Promise.all(
      tables.map(async (table) => {
        const columns = await new Promise<TableColumn[]>((resolve, reject) => {
          db.all(`PRAGMA table_info(${table.name})`, (err: Error | null, rows: any[]) => {
            if (err) {
              reject(err);
              return;
            }
            resolve(
              rows.map((row) => ({
                name: row.name,
                type: row.type,
                nullable: row.notnull === 0,
              }))
            );
          });
        });
        return { ...table, columns };
      })
    );

    schemaCache = {
      tables: tablesWithColumns,
      timestamp: now,
    };

    return tablesWithColumns;
  } catch (error) {
    console.error("Failed to fetch schema tables:", error);
    return schemaCache?.tables ?? [];
  }
}

export function getSchemaKeywords(): string[] {
  return [
    "SELECT",
    "FROM",
    "WHERE",
    "AND",
    "OR",
    "NOT",
    "IN",
    "IS",
    "NULL",
    "LIKE",
    "BETWEEN",
    "JOIN",
    "INNER",
    "LEFT",
    "RIGHT",
    "OUTER",
    "ON",
    "AS",
    "ORDER",
    "BY",
    "GROUP",
    "HAVING",
    "LIMIT",
    "OFFSET",
    "INSERT",
    "INTO",
    "VALUES",
    "UPDATE",
    "SET",
    "DELETE",
    "CREATE",
    "TABLE",
    "DROP",
    "ALTER",
    "INDEX",
    "VIEW",
    "DISTINCT",
    "UNION",
    "ALL",
    "EXISTS",
    "CASE",
    "WHEN",
    "THEN",
    "ELSE",
    "END",
    "ASC",
    "DESC",
    "PRIMARY",
    "KEY",
    "FOREIGN",
    "REFERENCES",
    "CONSTRAINT",
    "DEFAULT",
    "CHECK",
    "UNIQUE",
    "FULL",
    "CROSS",
    "NATURAL",
    "USING",
    "EXCEPT",
    "INTERSECT",
    "CAST",
    "COALESCE",
    "NULLIF",
    "COUNT",
    "SUM",
    "AVG",
    "MIN",
    "MAX",
    "ROUND",
    "UPPER",
    "LOWER",
    "LENGTH",
    "TRIM",
    "SUBSTRING",
    "REPLACE",
    "CONCAT",
    "NOW",
    "DATE",
    "TIMESTAMP",
    "VARCHAR",
    "INTEGER",
    "BIGINT",
    "FLOAT",
    "DOUBLE",
    "BOOLEAN",
    "TEXT",
    "BLOB",
  ];
}

export function buildSchemaCompletionSource(
  tables: DatabaseTable[]
): { label: string; type: string }[] {
  const completions: { label: string; type: string }[] = [];

  for (const table of tables) {
    completions.push({ label: table.name, type: "table" });
    for (const col of table.columns) {
      completions.push({ label: col.name, type: "column" });
    }
  }

  return completions;
}
