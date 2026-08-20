export const COMMENTS_SCHEMA = `
CREATE TABLE IF NOT EXISTS comments (
  id VARCHAR PRIMARY KEY,
  notebook_id VARCHAR,
  query_id VARCHAR,
  parent_id VARCHAR,
  content VARCHAR,
  created_by VARCHAR,
  created_at TIMESTAMP
)
`;
