-- Collaborative SQL Data Notebook Database Schema
-- Using DuckDB

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR PRIMARY KEY,
    email VARCHAR NOT NULL UNIQUE,
    name VARCHAR NOT NULL,
    passwordHash VARCHAR NOT NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notebooks (
    id VARCHAR PRIMARY KEY,
    title VARCHAR NOT NULL,
    description VARCHAR,
    ownerId VARCHAR NOT NULL REFERENCES users(id),
    teamId VARCHAR REFERENCES users(id),
    visibility VARCHAR NOT NULL DEFAULT 'private',
    isFavorite BOOLEAN DEFAULT FALSE,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cells (
    id VARCHAR PRIMARY KEY,
    notebookId VARCHAR NOT NULL REFERENCES notebooks(id),
    type VARCHAR NOT NULL,
    content TEXT NOT NULL,
    position INTEGER NOT NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS query_history (
    id VARCHAR PRIMARY KEY,
    notebookId VARCHAR NOT NULL REFERENCES notebooks(id),
    cellId VARCHAR NOT NULL REFERENCES cells(id),
    userId VARCHAR NOT NULL REFERENCES users(id),
    sql TEXT NOT NULL,
    columns JSON,
    rows JSON,
    executionTimeMs INTEGER,
    error TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS teams (
    id VARCHAR PRIMARY KEY,
    name VARCHAR NOT NULL,
    description VARCHAR,
    ownerId VARCHAR NOT NULL REFERENCES users(id),
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS team_members (
    id VARCHAR PRIMARY KEY,
    teamId VARCHAR NOT NULL REFERENCES teams(id),
    userId VARCHAR NOT NULL REFERENCES users(id),
    role VARCHAR NOT NULL DEFAULT 'member',
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(teamId, userId)
);

CREATE INDEX IF NOT EXISTS idx_notebooks_owner ON notebooks(ownerId);
CREATE INDEX IF NOT EXISTS idx_notebooks_team ON notebooks(teamId);
CREATE INDEX IF NOT EXISTS idx_cells_notebook ON cells(notebookId);
CREATE INDEX IF NOT EXISTS idx_query_history_notebook ON query_history(notebookId);
CREATE INDEX IF NOT EXISTS idx_query_history_user ON query_history(userId);
CREATE INDEX IF NOT EXISTS idx_team_members_team ON team_members(teamId);
CREATE INDEX IF NOT EXISTS idx_team_members_user ON team_members(userId);
