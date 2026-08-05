-- Notebooks table with tags support
CREATE TABLE IF NOT EXISTS notebooks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    tags TEXT, -- JSON array stored as text
    owner_id TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'private',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Index for faster lookups by owner
CREATE INDEX IF NOT EXISTS idx_notebooks_owner ON notebooks(owner_id);

-- Notebook cells table
CREATE TABLE IF NOT EXISTS notebook_cells (
    id TEXT PRIMARY KEY,
    notebook_id TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'sql',
    content TEXT NOT NULL,
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notebook_cells_notebook ON notebook_cells(notebook_id);

-- Query history table
CREATE TABLE IF NOT EXISTS query_history (
    id TEXT PRIMARY KEY,
    notebook_id TEXT NOT NULL,
    cell_id TEXT NOT NULL,
    sql TEXT NOT NULL,
    result TEXT,
    columns TEXT,
    execution_time_ms INTEGER,
    created_at TEXT NOT NULL,
    FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_query_history_notebook ON query_history(notebook_id);
