import type { Adapter } from "better-auth";
import { getDatabase, closeDatabase } from "@/config/database";
import { generateId } from "@/lib/utils";
import type { Database } from "duckdb";

// Better Auth adapter interface implementation for DuckDB
// Note: This is a custom implementation. If a official DuckDB adapter becomes available,
// it should be swapped in here.

export type DuckDBAdapterOptions = {
  db?: Database;
};

export function createDuckDBAdapter(
  options: DuckDBAdapterOptions = {}
): Adapter {
  const db = options.db ?? getDatabase();

  const run = (sql: string, params: unknown[] = []): { rows: unknown[]; columns: string[] } => {
    try {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const rows: unknown[] = [];
      let columns: string[] = [];
      while (stmt.fetch()) {
        const row: Record<string, unknown> = {};
        if (columns.length === 0) {
          columns = stmt.getColumnNames();
        }
        for (const col of columns) {
          row[col] = stmt.getColumnValue(col);
        }
        rows.push(row);
      }
      stmt.close();
      return { rows, columns };
    } catch (error) {
      console.error("DuckDB adapter query error:", error, "SQL:", sql, "Params:", params);
      throw error;
    }
  };

  const runOne = (sql: string, params: unknown[] = []): unknown | null => {
    const { rows } = run(sql, params);
    return rows.length > 0 ? rows[0] : null;
  };

  return {
    // User operations
    createUser: async (data) => {
      const id = generateId();
      const now = new Date().toISOString();
      run(
        `INSERT INTO users (id, name, email, emailVerified, image, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.name ?? null,
          data.email,
          data.emailVerified ? 1 : 0,
          data.image ?? null,
          now,
          now,
        ]
      );
      return {
        id,
        name: data.name ?? null,
        email: data.email,
        emailVerified: data.emailVerified ?? false,
        image: data.image ?? null,
        createdAt: now,
        updatedAt: now,
      };
    },

    getUser: async (id) => {
      const user = runOne(
        `SELECT id, name, email, emailVerified, image, createdAt, updatedAt FROM users WHERE id = ?`,
        [id]
      ) as Record<string, unknown> | null;
      if (!user) return null;
      return {
        id: user.id as string,
        name: user.name as string | null,
        email: user.email as string,
        emailVerified: Boolean(user.emailVerified),
        image: user.image as string | null,
        createdAt: user.createdAt as string,
        updatedAt: user.updatedAt as string,
      };
    },

    getUserByEmail: async (email) => {
      const user = runOne(
        `SELECT id, name, email, emailVerified, image, createdAt, updatedAt FROM users WHERE email = ?`,
        [email]
      ) as Record<string, unknown> | null;
      if (!user) return null;
      return {
        id: user.id as string,
        name: user.name as string | null,
        email: user.email as string,
        emailVerified: Boolean(user.emailVerified),
        image: user.image as string | null,
        createdAt: user.createdAt as string,
        updatedAt: user.updatedAt as string,
      };
    },

    getUserById: async (id) => {
      const user = runOne(
        `SELECT id, name, email, emailVerified, image, createdAt, updatedAt FROM users WHERE id = ?`,
        [id]
      ) as Record<string, unknown> | null;
      if (!user) return null;
      return {
        id: user.id as string,
        name: user.name as string | null,
        email: user.email as string,
        emailVerified: Boolean(user.emailVerified),
        image: user.image as string | null,
        createdAt: user.createdAt as string,
        updatedAt: user.updatedAt as string,
      };
    },

    updateUser: async (id, data) => {
      const now = new Date().toISOString();
      const updates: string[] = [];
      const params: unknown[] = [];

      if (data.name !== undefined) {
        updates.push("name = ?");
        params.push(data.name);
      }
      if (data.email !== undefined) {
        updates.push("email = ?");
        params.push(data.email);
      }
      if (data.emailVerified !== undefined) {
        updates.push("emailVerified = ?");
        params.push(data.emailVerified ? 1 : 0);
      }
      if (data.image !== undefined) {
        updates.push("image = ?");
        params.push(data.image);
      }
      if (data.password !== undefined) {
        updates.push("password = ?");
        params.push(data.password);
      }

      updates.push("updatedAt = ?");
      params.push(now);
      params.push(id);

      run(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);

      const user = runOne(
        `SELECT id, name, email, emailVerified, image, createdAt, updatedAt FROM users WHERE id = ?`,
        [id]
      ) as Record<string, unknown> | null;
      if (!user) return null;
      return {
        id: user.id as string,
        name: user.name as string | null,
        email: user.email as string,
        emailVerified: Boolean(user.emailVerified),
        image: user.image as string | null,
        createdAt: user.createdAt as string,
        updatedAt: user.updatedAt as string,
      };
    },

    deleteUser: async (id) => {
      run(`DELETE FROM users WHERE id = ?`, [id]);
      return true;
    },

    // Session operations
    createSession: async (data) => {
      const id = generateId();
      const now = new Date().toISOString();
      run(
        `INSERT INTO sessions (id, userId, expiresAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?)`,
        [id, data.userId, data.expiresAt, now, now]
      );
      return {
        id,
        userId: data.userId,
        expiresAt: data.expiresAt,
        createdAt: now,
        updatedAt: now,
      };
    },

    getSession: async (id) => {
      const session = runOne(
        `SELECT id, userId, expiresAt, createdAt, updatedAt FROM sessions WHERE id = ?`,
        [id]
      ) as Record<string, unknown> | null;
      if (!session) return null;
      return {
        id: session.id as string,
        userId: session.userId as string,
        expiresAt: session.expiresAt as string,
        createdAt: session.createdAt as string,
        updatedAt: session.updatedAt as string,
      };
    },

    updateSession: async (id, data) => {
      const now = new Date().toISOString();
      const updates: string[] = [];
      const params: unknown[] = [];

      if (data.expiresAt !== undefined) {
        updates.push("expiresAt = ?");
        params.push(data.expiresAt);
      }
      updates.push("updatedAt = ?");
      params.push(now);
      params.push(id);

      run(`UPDATE sessions SET ${updates.join(", ")} WHERE id = ?`, params);

      const session = runOne(
        `SELECT id, userId, expiresAt, createdAt, updatedAt FROM sessions WHERE id = ?`,
        [id]
      ) as Record<string, unknown> | null;
      if (!session) return null;
      return {
        id: session.id as string,
        userId: session.userId as string,
        expiresAt: session.expiresAt as string,
        createdAt: session.createdAt as string,
        updatedAt: session.updatedAt as string,
      };
    },

    deleteSession: async (id) => {
      run(`DELETE FROM sessions WHERE id = ?`, [id]);
      return true;
    },

    // Account operations
    createAccount: async (data) => {
      const id = generateId();
      const now = new Date().toISOString();
      run(
        `INSERT INTO accounts (id, userId, accountId, providerId, accessToken, refreshToken, idToken, password, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.userId,
          data.accountId ?? null,
          data.providerId,
          data.accessToken ?? null,
          data.refreshToken ?? null,
          data.idToken ?? null,
          data.password ?? null,
          now,
          now,
        ]
      );
      return {
        id,
        userId: data.userId,
        accountId: data.accountId ?? null,
        providerId: data.providerId,
        accessToken: data.accessToken ?? null,
        refreshToken: data.refreshToken ?? null,
        idToken: data.idToken ?? null,
        password: data.password ?? null,
        createdAt: now,
        updatedAt: now,
      };
    },

    getAccount: async (userId, providerId) => {
      const account = runOne(
        `SELECT id, userId, accountId, providerId, accessToken, refreshToken, idToken, password, createdAt, updatedAt
         FROM accounts WHERE userId = ? AND providerId = ?`,
        [userId, providerId]
      ) as Record<string, unknown> | null;
      if (!account) return null;
      return {
        id: account.id as string,
        userId: account.userId as string,
        accountId: account.accountId as string | null,
        providerId: account.providerId as string,
        accessToken: account.accessToken as string | null,
        refreshToken: account.refreshToken as string | null,
        idToken: account.idToken as string | null,
        password: account.password as string | null,
        createdAt: account.createdAt as string,
        updatedAt: account.updatedAt as string,
      };
    },

    getAccountByAccountId: async (accountId, providerId) => {
      const account = runOne(
        `SELECT id, userId, accountId, providerId, accessToken, refreshToken, idToken, password, createdAt, updatedAt
         FROM accounts WHERE accountId = ? AND providerId = ?`,
        [accountId, providerId]
      ) as Record<string, unknown> | null;
      if (!account) return null;
      return {
        id: account.id as string,
        userId: account.userId as string,
        accountId: account.accountId as string | null,
        providerId: account.providerId as string,
        accessToken: account.accessToken as string | null,
        refreshToken: account.refreshToken as string | null,
        idToken: account.idToken as string | null,
        password: account.password as string | null,
        createdAt: account.createdAt as string,
        updatedAt: account.updatedAt as string,
      };
    },

    updateAccount: async (userId, providerId, data) => {
      const now = new Date().toISOString();
      const updates: string[] = [];
      const params: unknown[] = [];

      if (data.accessToken !== undefined) {
        updates.push("accessToken = ?");
        params.push(data.accessToken);
      }
      if (data.refreshToken !== undefined) {
        updates.push("refreshToken = ?");
        params.push(data.refreshToken);
      }
      if (data.idToken !== undefined) {
        updates.push("idToken = ?");
        params.push(data.idToken);
      }
      if (data.password !== undefined) {
        updates.push("password = ?");
        params.push(data.password);
      }

      updates.push("updatedAt = ?");
      params.push(now);
      params.push(userId);
      params.push(providerId);

      run(`UPDATE accounts SET ${updates.join(", ")} WHERE userId = ? AND providerId = ?`, params);

      const account = runOne(
        `SELECT id, userId, accountId, providerId, accessToken, refreshToken, idToken, password, createdAt, updatedAt
         FROM accounts WHERE userId = ? AND providerId = ?`,
        [userId, providerId]
      ) as Record<string, unknown> | null;
      if (!account) return null;
      return {
        id: account.id as string,
        userId: account.userId as string,
        accountId: account.accountId as string | null,
        providerId: account.providerId as string,
        accessToken: account.accessToken as string | null,
        refreshToken: account.refreshToken as string | null,
        idToken: account.idToken as string | null,
        password: account.password as string | null,
        createdAt: account.createdAt as string,
        updatedAt: account.updatedAt as string,
      };
    },

    deleteAccount: async (userId, providerId) => {
      run(`DELETE FROM accounts WHERE userId = ? AND providerId = ?`, [userId, providerId]);
      return true;
    },

    // Verification operations
    createVerification: async (data) => {
      const id = generateId();
      const now = new Date().toISOString();
      run(
        `INSERT INTO verifications (id, identifier, value, expiresAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, data.identifier, data.value, data.expiresAt, now, now]
      );
      return {
        id,
        identifier: data.identifier,
        value: data.value,
        expiresAt: data.expiresAt,
        createdAt: now,
        updatedAt: now,
      };
    },

    getVerification: async (id) => {
      const verification = runOne(
        `SELECT id, identifier, value, expiresAt, createdAt, updatedAt FROM verifications WHERE id = ?`,
        [id]
      ) as Record<string, unknown> | null;
      if (!verification) return null;
      return {
        id: verification.id as string,
        identifier: verification.identifier as string,
        value: verification.value as string,
        expiresAt: verification.expiresAt as string,
        createdAt: verification.createdAt as string,
        updatedAt: verification.updatedAt as string,
      };
    },

    deleteVerification: async (id) => {
      run(`DELETE FROM verifications WHERE id = ?`, [id]);
      return true;
    },
  };
}

// Initialize schema tables if they don't exist
export function initializeAuthSchema(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT,
      email TEXT UNIQUE,
      emailVerified BOOLEAN DEFAULT 0,
      image TEXT,
      createdAt TIMESTAMP,
      updatedAt TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      userId TEXT,
      expiresAt TIMESTAMP,
      createdAt TIMESTAMP,
      updatedAt TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      userId TEXT,
      accountId TEXT,
      providerId TEXT,
      accessToken TEXT,
      refreshToken TEXT,
      idToken TEXT,
      password TEXT,
      createdAt TIMESTAMP,
      updatedAt TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS verifications (
      id TEXT PRIMARY KEY,
      identifier TEXT,
      value TEXT,
      expiresAt TIMESTAMP,
      createdAt TIMESTAMP,
      updatedAt TIMESTAMP
    );
  `);
}
