import { Database } from 'duckdb-async';

let dbInstance: Database | null = null;

export function getDatabase(): Database {
  if (!dbInstance) {
    throw new Error('Database not initialized');
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close().catch(() => {});
    dbInstance = null;
  }
}

function initializeSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS notebooks (
      id VARCHAR PRIMARY KEY,
      title VARCHAR NOT NULL,
      content TEXT,
      folder_id VARCHAR,
      owner_id VARCHAR NOT NULL,
      is_public BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notebook_invites (
      id VARCHAR PRIMARY KEY,
      notebook_id VARCHAR NOT NULL,
      user_id VARCHAR NOT NULL,
      invited_by VARCHAR NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS folders (
      id VARCHAR PRIMARY KEY,
      name VARCHAR NOT NULL,
      parent_id VARCHAR,
      owner_id VARCHAR NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS queries (
      id VARCHAR PRIMARY KEY,
      notebook_id VARCHAR NOT NULL,
      sql TEXT NOT NULL,
      result TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tags (
      id VARCHAR PRIMARY KEY,
      name VARCHAR NOT NULL UNIQUE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notebook_tags (
      notebook_id VARCHAR NOT NULL,
      tag_id VARCHAR NOT NULL,
      PRIMARY KEY (notebook_id, tag_id),
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id),
      FOREIGN KEY (tag_id) REFERENCES tags(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS profiles (
      id VARCHAR PRIMARY KEY,
      user_id VARCHAR NOT NULL UNIQUE,
      display_name VARCHAR,
      avatar VARCHAR,
      bio TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id VARCHAR PRIMARY KEY,
      user_id VARCHAR NOT NULL,
      token VARCHAR NOT NULL UNIQUE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function initializeDatabase(db: Database): Promise<void> {
  await initializeSchema(db);
}
