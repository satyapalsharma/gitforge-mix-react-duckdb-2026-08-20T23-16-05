export const env = {
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME ?? "Collaborative SQL Data Notebook",
  VITE_API_URL: import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8090",
  VITE_DUCKDB_PATH: import.meta.env.VITE_DUCKDB_PATH ?? "./data/notebook.duckdb",
  VITE_ENABLE_REALTIME: import.meta.env.VITE_ENABLE_REALTIME === "true",
} as const;

export type Env = typeof env;
