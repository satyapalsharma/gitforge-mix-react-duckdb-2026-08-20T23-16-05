import type { QueryResult, QueryExecutionRequest, QueryHistoryEntry } from "@/types/query";
import { QueryModel } from "@/models/Query.model";
import { BadRequestError, UnauthorizedError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { queryExecutionSchema } from "@/lib/validation";
import { getDatabase } from "@/config/database";

const queryModel = new QueryModel();

export class QueryService {
  static async execute(request: QueryExecutionRequest): Promise<QueryResult> {
    const validated = queryExecutionSchema.parse(request);
    return queryModel.execute(validated);
  }

  static async executeWithValidation(
    sql: string,
    userId: string
  ): Promise<{ result: QueryResult; safe: boolean }> {
    const trimmed = sql.trim().toLowerCase();

    const dangerousPatterns = [
      /\bdrop\s+database\b/i,
      /\bdrop\s+table\b/i,
      /\btruncate\b/i,
      /\balter\s+table\b/i,
      /\bcreate\s+user\b/i,
      /\bgrant\b/i,
      /\brevoke\b/i,
    ];

    const isDangerous = dangerousPatterns.some((pattern) => pattern.test(trimmed));

    if (isDangerous) {
      logger.warn("Potentially dangerous query blocked", { sql, userId });
      throw new BadRequestError("Query contains potentially dangerous operations");
    }

    try {
      const result = await queryModel.execute({ sql });
      return { result, safe: true };
    } catch (error) {
      logger.error("Query execution failed", error);
      throw new BadRequestError(error instanceof Error ? error.message : "Query execution failed");
    }
  }

  static getHistoryForNotebook(notebookId: string): QueryHistoryEntry[] {
    return queryModel.getHistoryForNotebook(notebookId);
  }

  static getHistoryForCell(cellId: string): QueryHistoryEntry[] {
    return queryModel.getHistoryForCell(cellId);
  }
}
