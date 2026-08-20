export const SCHEDULED_QUERIES_SCHEMA: string = `
  CREATE TABLE IF NOT EXISTS scheduled_queries (
    id VARCHAR PRIMARY KEY,
    notebook_id VARCHAR,
    query VARCHAR,
    interval VARCHAR,
    next_run_at TIMESTAMP,
    last_run_at TIMESTAMP,
    status VARCHAR,
    created_by VARCHAR,
    created_at TIMESTAMP
  )
`;
