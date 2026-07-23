import type { DatabaseConnection, DatabaseTable, TableColumn } from "@/types/database";
import { getDatabase, closeDatabase } from "@/config/database";
import { logger } from "@/lib/logger";
import { NotFoundError, InternalServerError } from "@/lib/errors";
import { generateId } from "@/lib/utils";

export class DatabaseService {
  static async getTables(): Promise<DatabaseTable[]> {
    const db = getDatabase();

    return new Promise<DatabaseTable[]>((resolve, reject) => {
      db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", (err: Error | null, rows: { name: string }[]) => {
        if (err) {
          logger.error("Failed to fetch tables", err);
          reject(new InternalServerError("Failed to fetch database tables"));
          return;
        }

        const tables: DatabaseTable[] = rows.map((row) => ({
          name: row.name,
          columns: [],
        }));

        resolve(tables);
      });
    });
  }

  static async getTableSchema(tableName: string): Promise<DatabaseTable> {
    const db = getDatabase();

    return new Promise<DatabaseTable>((resolve, reject) => {
      db.all(`PRAGMA table_info(${tableName})`, (err: Error | null, rows: any[]) => {
        if (err) {
          logger.error("Failed to fetch table schema", { tableName, error: err });
          reject(new NotFoundError(`Table '${tableName}' not found`));
          return;
        }

        const columns: TableColumn[] = rows.map((row) => ({
          name: row.name,
          type: row.type,
          nullable: row.notnull === 0,
        }));

        resolve({
          name: tableName,
          columns,
        });
      });
    });
  }

  static async getTableData(tableName: string, limit: number = 100): Promise<{ columns: string[]; rows: Record<string, unknown>[] }> {
    const db = getDatabase();

    return new Promise((resolve, reject) => {
      db.all(`SELECT * FROM ${tableName} LIMIT ${limit}`, (err: Error | null, rows: Record<string, unknown>[]) => {
        if (err) {
          logger.error("Failed to fetch table data", { tableName, error: err });
          reject(new NotFoundError(`Table '${tableName}' not found`));
          return;
        }

        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        resolve({ columns, rows });
      });
    });
  }

  static async runQuery(sql: string): Promise<{ columns: string[]; rows: Record<string, unknown>[] }> {
    const db = getDatabase();

    return new Promise((resolve, reject) => {
      db.all(sql, (err: Error | null, rows: Record<string, unknown>[]) => {
        if (err) {
          logger.error("Query execution failed", { sql, error: err });
          reject(new InternalServerError(err.message));
          return;
        }

        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        resolve({ columns, rows });
      });
    });
  }

  static async importCsv(tableName: string, csvPath: string): Promise<void> {
    const db = getDatabase();

    db.exec(`CREATE TABLE IF NOT EXISTS ${tableName} AS SELECT * FROM read_csv_auto('${csvPath}')`, (err) => {
      if (err) {
        logger.error("Failed to import CSV", { tableName, csvPath, error: err });
        throw new InternalServerError("Failed to import CSV");
      }
      logger.info("CSV imported", { tableName, csvPath });
    });
  }

  static async exportToCsv(tableName: string, outputPath: string): Promise<void> {
    const db = getDatabase();

    db.exec(`COPY ${tableName} TO '${outputPath}' (HEADER, DELIMITER ',')`, (err) => {
      if (err) {
        logger.error("Failed to export CSV", { tableName, outputPath, error: err });
        throw new InternalServerError("Failed to export CSV");
      }
      logger.info("CSV exported", { tableName, outputPath });
    });
  }
}
