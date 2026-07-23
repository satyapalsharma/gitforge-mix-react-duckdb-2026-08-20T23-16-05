export const APP_NAME = "Collaborative SQL Data Notebook";

export const STORAGE_KEYS = {
  AUTH_TOKEN: "auth_token",
  USER: "user",
  THEME: "theme",
} as const;

export const DEFAULT_NOTEBOOK_VISIBILITY = "private" as const;

export const MAX_QUERY_EXECUTION_TIME_MS = 30_000;

export const MAX_RESULT_ROWS = 10_000;
