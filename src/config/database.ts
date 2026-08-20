import Database from "duckdb";
import { logger } from "@/lib/logger";
import { env } from "@/config/env";
import { initializeTemplateSchema } from "@/db/templates-schema";

let dbInstance: Database | null = null;

export function getDatabase(): Database {
  if (!dbInstance) {
    try {
      dbInstance = new Database(env.VITE_DUCKDB_PATH);
      logger.info("DuckDB initialized", { path: env.VITE_DUCKDB_PATH });
      initializeSchema(dbInstance);
      initializeTemplateSchema(dbInstance);
    } catch (error) {
      logger.error("Failed to initialize DuckDB", error);
      throw new Error("Database initialization failed");
    }
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close(() => {
      logger.info("DuckDB connection closed");
      dbInstance = null;
    });
  }
}

function initializeSchema(db: Database): void {
  db.exec(
    `CREATE TABLE IF NOT EXISTS notebooks (
      id VARCHAR PRIMARY KEY,
      title VARCHAR NOT NULL,
      description VARCHAR,
      visibility VARCHAR NOT NULL DEFAULT 'private',
      owner_id VARCHAR NOT NULL,
      team_id VARCHAR,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create notebooks table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS cells (
      id VARCHAR PRIMARY KEY,
      notebook_id VARCHAR NOT NULL,
      section_id VARCHAR,
      type VARCHAR NOT NULL,
      content VARCHAR NOT NULL,
      position INTEGER NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create cells table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS notebook_sections (
      id VARCHAR PRIMARY KEY,
      notebook_id VARCHAR NOT NULL,
      name VARCHAR NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      is_collapsed INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create notebook_sections table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS query_history (
      id VARCHAR PRIMARY KEY,
      notebook_id VARCHAR NOT NULL,
      cell_id VARCHAR NOT NULL,
      user_id VARCHAR NOT NULL,
      sql VARCHAR NOT NULL,
      result VARCHAR,
      error VARCHAR,
      executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create query_history table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS teams (
      id VARCHAR PRIMARY KEY,
      name VARCHAR NOT NULL,
      description VARCHAR,
      owner_id VARCHAR NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create teams table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS team_members (
      id VARCHAR PRIMARY KEY,
      team_id VARCHAR NOT NULL,
      user_id VARCHAR NOT NULL,
      role VARCHAR NOT NULL DEFAULT 'member',
      joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create team_members table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS users (
      id VARCHAR PRIMARY KEY,
      email VARCHAR NOT NULL UNIQUE,
      name VARCHAR NOT NULL,
      displayName VARCHAR,
      avatar VARCHAR,
      bio VARCHAR,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create users table", err);
      }
    }
  );

  db.exec(
    `CREATE TABLE IF NOT EXISTS notebook_invites (
      id VARCHAR PRIMARY KEY,
      notebook_id VARCHAR NOT NULL,
      inviter_id VARCHAR NOT NULL,
      invitee_email VARCHAR NOT NULL,
      invitee_id VARCHAR,
      role VARCHAR NOT NULL DEFAULT 'viewer',
      status VARCHAR NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE
    )`,
    (err) => {
      if (err) {
        logger.error("Failed to create notebook_invites table", err);
      }
    }
  );

  db.exec(
    `CREATE INDEX IF NOT EXISTS idx_invites_notebook ON notebook_invites(notebook_id)`,
    (err) => {
      if (err) {
        logger.error("Failed to create invites notebook index", err);
      }
    }
  );

  db.exec(
    `CREATE INDEX IF NOT EXISTS idx_invites_invitee_email ON notebook_invites(invitee_email)`,
    (err) => {
      if (err) {
        logger.error("Failed to create invites invitee email index", err);
      }
    }
  );

  db.exec(
    `CREATE INDEX IF NOT EXISTS idx_invites_status ON notebook_invites(status)`,
    (err) => {
      if (err) {
        logger.error("Failed to create invites status index", err);
      }
    }
  );
}
