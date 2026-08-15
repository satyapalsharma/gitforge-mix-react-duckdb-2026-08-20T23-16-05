export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  executionTimeMs: number;
  cached?: boolean;
}

export interface SqlErrorPosition {
  line: number;
  column: number;
  /** 0-based character offset in the SQL string */
  offset: number;
}

export interface QueryHistoryEntry {
  id: string;
  notebookId: string;
  cellId: string;
  userId: string;
  sql: string;
  result?: QueryResult;
  error?: string;
  errorPosition?: SqlErrorPosition;
  executedAt: Date;
}

export interface QueryExecutionRequest {
  sql: string;
  databaseId?: string;
  parameters?: Record<string, unknown>;
}
