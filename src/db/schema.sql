-- Better Auth tables for DuckDB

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
