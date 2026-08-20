import { getDatabase } from '../config/database';
import { logger } from '../lib/logger';
import { v4 as uuidv4 } from 'uuid';
import type { Database } from 'duckdb';

export interface ScheduledQuery {
  id: string;
  notebook_id: string;
  query: string;
  interval: 'hourly' | 'daily';
  next_run_at: string;
  last_run_at: string | null;
  status: 'active' | 'paused' | 'failed';
  created_by: string;
  created_at: string;
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  error?: string;
}

export function startScheduler(): void {
  const TICK_MS = 60 * 1000; // 1 minute

  setInterval(async () => {
    try {
      await runScheduledQueries();
    } catch (error) {
      logger.error('Scheduler tick failed', error);
    }
  }, TICK_MS);

  logger.info('Scheduler started');
}

async function runScheduledQueries(): Promise<void> {
  const db = getDatabase();
  const now = new Date().toISOString();

  const stmt = db.prepare(
    "SELECT * FROM scheduled_queries WHERE next_run_at <= ? AND status = 'active'"
  );
  const rows = stmt.all() as ScheduledQuery[];
  stmt.close();

  logger.info(`Scheduler found ${rows.length} scheduled queries to execute`);

  for (const schedule of rows) {
    await executeScheduledQuery(db, schedule, now);
  }
}

async function executeScheduledQuery(
  db: Database,
  schedule: ScheduledQuery,
  now: string
): Promise<void> {
  try {
    const result = await executeQuery(db, schedule.query);

    if (result.error) {
      throw new Error(result.error);
    }

    await appendResultToNotebook(db, schedule.notebook_id, schedule.query, result);

    const nextRunAt = computeNextRunAt(schedule.interval);
    const updateStmt = db.prepare(
      "UPDATE scheduled_queries SET last_run_at = ?, next_run_at = ? WHERE id = ?"
    );
    updateStmt.run(now, nextRunAt, schedule.id);
    updateStmt.close();

    logger.info(`Scheduled query ${schedule.id} executed successfully`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    const failStmt = db.prepare(
      "UPDATE scheduled_queries SET status = 'failed' WHERE id = ?"
    );
    failStmt.run(schedule.id);
    failStmt.close();

    await sendFailureNotification(schedule, errorMessage);

    logger.error(`Scheduled query ${schedule.id} failed: ${errorMessage}`);
  }
}

async function executeQuery(db: Database, sql: string): Promise<QueryResult> {
  try {
    const stmt = db.prepare(sql);
    const columns = stmt.getColumnNames();
    const rows: Record<string, unknown>[] = [];

    while (stmt.fetch()) {
      const row: Record<string, unknown> = {};
      for (const col of columns) {
        row[col] = stmt.getColumnValue(col);
      }
      rows.push(row);
    }

    stmt.close();

    return {
      columns,
      rows,
      rowCount: rows.length,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error('Query execution failed', { sql, error: errorMessage });
    return {
      columns: [],
      rows: [],
      rowCount: 0,
      error: errorMessage,
    };
  }
}

async function appendResultToNotebook(
  db: Database,
  notebookId: string,
  query: string,
  result: QueryResult
): Promise<void> {
  const notebookStmt = db.prepare('SELECT content FROM notebooks WHERE id = ?');
  const row = notebookStmt.get(notebookId) as { content: string } | undefined;
  notebookStmt.close();

  if (!row) {
    throw new Error(`Notebook ${notebookId} not found`);
  }

  let content: Record<string, unknown>[] = [];
  try {
    const parsed = JSON.parse(row.content || '[]');
    content = Array.isArray(parsed) ? parsed : [];
  } catch {
    content = [];
  }

  const resultBlock = {
    id: uuidv4(),
    type: 'query_result',
    query,
    result: {
      columns: result.columns,
      rows: result.rows,
      rowCount: result.rowCount,
    },
    executedAt: new Date().toISOString(),
  };

  content.push(resultBlock);

  const updateStmt = db.prepare('UPDATE notebooks SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
  updateStmt.run(JSON.stringify(content), notebookId);
  updateStmt.close();
}

function computeNextRunAt(interval: string): string {
  const now = new Date();

  if (interval === 'hourly') {
    now.setHours(now.getHours() + 1);
  } else if (interval === 'daily') {
    now.setDate(now.getDate() + 1);
  }

  return now.toISOString();
}

async function sendFailureNotification(
  schedule: ScheduledQuery,
  errorMessage: string
): Promise<void> {
  try {
    const db = getDatabase();
    const userStmt = db.prepare('SELECT email FROM users WHERE id = ?');
    const userRow = userStmt.get(schedule.created_by) as { email: string } | undefined;
    userStmt.close();

    const recipientEmail = userRow?.email || 'unknown@example.com';

    // Mock email notification - in production, use a real email service like nodemailer
    logger.info(`[EMAIL] Scheduled query ${schedule.id} failed for user ${recipientEmail}`);
    logger.info(`[EMAIL] Error: ${errorMessage}`);
    logger.info(`[EMAIL] Query: ${schedule.query}`);
  } catch (error) {
    logger.error('Failed to send failure notification', error);
  }
}
