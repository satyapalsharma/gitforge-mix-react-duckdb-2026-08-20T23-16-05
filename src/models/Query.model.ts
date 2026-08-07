import type { QueryResult, QueryHistoryEntry, QueryExecutionRequest } from "@/types/query";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { getDatabase } from "@/config/database";
import { parseSqlError } from "@/lib/sql-error-parser";

export class QueryModel extends BaseModel<QueryHistoryEntry> {
  protected tableName = "query_history";

  private history: Map<string, QueryHistoryEntry> = new Map();

  constructor() {
    super();
  }

  async execute(request: QueryExecutionRequest): Promise<QueryResult> {
    const db = getDatabase();
    const startTime = Date.now();

    return new Promise<QueryResult>((resolve, reject) => {
      db.all(request.sql, (err: Error | null, rows: Record<string, unknown>[]) => {
        const executionTimeMs = Date.now() - startTime;

        if (err) {
          logger.error("Query execution failed", { sql: request.sql, error: err.message });
          const parsed = parseSqlError(err.message);
          reject(new Error(parsed.message));
          return;
        }

        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        const result: QueryResult = {
          columns,
          rows: rows.slice(0, 10000),
          rowCount: rows.length,
          executionTimeMs,
        };

        logger.info("Query executed", {
          sql: request.sql,
          rowCount: result.rowCount,
          executionTimeMs,
        });

        resolve(result);
      });
    });
  }

  recordExecution(
    notebookId: string,
    cellId: string,
    userId: string,
    sql: string,
    result?: QueryResult,
    error?: string
  ): QueryHistoryEntry {
    const entry: QueryHistoryEntry = {
      id: generateId(),
      notebookId,
      cellId,
      userId,
      sql,
      result,
      error,
      executedAt: new Date(),
    };

    this.history.set(entry.id, entry);
    return entry;
  }

  getHistoryForNotebook(notebookId: string): QueryHistoryEntry[] {
    return Array.from(this.history.values())
      .filter((entry) => entry.notebookId === notebookId)
      .sort((a, b) => b.executedAt.getTime() - a.executedAt.getTime());
  }

  getHistoryForCell(cellId: string): QueryHistoryEntry[] {
    return Array.from(this.history.values())
      .filter((entry) => entry.cellId === cellId)
      .sort((a, b) => b.executedAt.getTime() - a.executedAt.getTime());
  }

  toJSON(): QueryHistoryEntry {
    throw new Error("Use toJSON on a specific history entry");
  }
}
