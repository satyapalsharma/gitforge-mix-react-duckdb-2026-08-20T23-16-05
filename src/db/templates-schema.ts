import Database from "duckdb";
import { logger } from "@/lib/logger";

export function initializeTemplateSchema(db: Database): void {
  db.exec(
    `CREATE TABLE IF NOT EXISTS notebook_templates (
      id VARCHAR PRIMARY KEY,
      name VARCHAR NOT NULL,
      description VARCHAR,
      content VARCHAR NOT NULL,
      is_public BOOLEAN NOT NULL DEFAULT FALSE,
      created_by VARCHAR NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create notebook_templates table", err);
      }
    }
  );

  db.exec(
    `CREATE INDEX IF NOT EXISTS idx_templates_created_by ON notebook_templates(created_by)`,
    (err) => {
      if (err) {
        logger.error("Failed to create templates created_by index", err);
      }
    }
  );

  db.exec(
    `CREATE INDEX IF NOT EXISTS idx_templates_is_public ON notebook_templates(is_public)`,
    (err) => {
      if (err) {
        logger.error("Failed to create templates is_public index", err);
      }
    }
  );
}
