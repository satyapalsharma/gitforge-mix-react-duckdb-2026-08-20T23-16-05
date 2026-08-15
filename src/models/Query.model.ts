import type { QueryResult, QueryHistoryEntry, QueryExecutionRequest } from "@/types/query";
import { BaseModel } from "@/models/BaseModel";
import { generateId } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { getDatabase } from "@/config/database";
import { queryResultCache } from "@/lib/query-cache";

export class QueryModel extends BaseModel<QueryHistoryEntry> {
  protected tableName = "query_history";
  private history: Map<string, QueryHistoryEntry> = new Map();

  async execute(request: QueryExecutionRequest & { notebookId?: string }): Promise<QueryResult> {
    const parameters = request.parameters ? Object.values(request.parameters) : [];
    if (request.notebookId) {
      const cached = queryResultCache.get<QueryResult>(request.notebookId, request.sql, parameters);
      if (cached) return { ...cached.result, cached: true };
    }

    const db = getDatabase();
    const startTime = Date.now();
    return new Promise<QueryResult>((resolve, reject) => {
      db.all(request.sql, (err: Error | null, rows: Record<string, unknown>[]) => {
        const executionTimeMs = Date.now() - startTime;
        if (err) {
          logger.error("Query execution failed", { sql: request.sql, error: err.message });
          reject(new Error(err.message));
          return;
        }
        const result: QueryResult = {
          columns: rows.length > 0 ? Object.keys(rows[0]) : [],
          rows: rows.slice(0, 10000),
          rowCount: rows.length,
          executionTimeMs,
        };
        if (request.notebookId) queryResultCache.set(request.notebookId, request.sql, parameters, result);
        logger.info("Query executed", { sql: request.sql, rowCount: result.rowCount, executionTimeMs });
        resolve(result);
      });
    });
  }

  recordExecution(notebookId: string, cellId: string, userId: string, sql: string, result?: QueryResult, error?: string): QueryHistoryEntry {
    const entry: QueryHistoryEntry = { id: generateId(), notebookId, cellId, userId, sql, result, error, executedAt: new Date() };
    this.history.set(entry.id, entry);
    return entry;
  }

  getHistoryForNotebook(notebookId: string): QueryHistoryEntry[] {
    return Array.from(this.history.values()).filter((entry) => entry.notebookId === notebookId).sort((a, b) => b.executedAt.getTime() - a.executedAt.getTime());
  }

  getHistoryForCell(cellId: string): QueryHistoryEntry[] {
    return Array.from(this.history.values()).filter((entry) => entry.cellId === cellId).sort((a, b) => b.executedAt.getTime() - a.executedAt.getTime());
  }

  toJSON(): QueryHistoryEntry { throw new Error("Use toJSON on a specific history entry"); }
}
