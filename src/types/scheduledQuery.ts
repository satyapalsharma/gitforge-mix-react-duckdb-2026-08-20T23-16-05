export interface ScheduledQuery {
  id: string;
  notebookId: string;
  query: string;
  interval: "hourly" | "daily";
  nextRunAt: string;
  lastRunAt: string | null;
  status: "active" | "paused" | "failed";
  createdBy: string;
  createdAt: string;
}

export interface CreateScheduledQueryInput {
  notebookId: string;
  query: string;
  interval: "hourly" | "daily";
  nextRunAt: string;
}

export interface UpdateScheduledQueryInput {
  query?: string;
  interval?: "hourly" | "daily";
  nextRunAt?: string;
  lastRunAt?: string | null;
  status?: "active" | "paused" | "failed";
}
