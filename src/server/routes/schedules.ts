import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getDatabase } from '../../config/database';
import { v4 as uuidv4 } from 'uuid';
import { getAuthUser } from '../../api/middleware/auth';
import { AuthService } from '../../api/auth';
import { UnauthorizedError, ForbiddenError, BadRequestError, NotFoundError } from '../../lib/errors';
import type { AuthenticatedRequest } from '../../api/middleware/auth';

const router = Router();

interface AuthenticatedSchedulesRequest extends AuthenticatedRequest {}

function getAuthUserSchedules(req: AuthenticatedSchedulesRequest): { id: string; email: string } {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization token');
  }

  const token = authHeader.substring(7);
  const session = AuthService.validateSession(token);

  if (!session) {
    throw new UnauthorizedError('Invalid or expired session');
  }

  req.userId = session.user.id;
  return { id: session.user.id, email: session.user.email };
}

const createScheduleSchema = z.object({
  query: z.string().min(1),
  interval: z.enum(['hourly', 'daily']),
});

const updateScheduleSchema = z.object({
  status: z.enum(['active', 'paused']).optional(),
});

router.post('/api/notebooks/:id/schedules', async (req: AuthenticatedSchedulesRequest, res: Response) => {
  try {
    const user = getAuthUserSchedules(req);
    const { id: notebookId } = req.params;
    const { query, interval } = createScheduleSchema.parse(req.body);

    const db = getDatabase();

    // Verify notebook exists and user has access
    const notebookStmt = db.prepare('SELECT owner_id FROM notebooks WHERE id = ?');
    const notebookRow = notebookStmt.get(notebookId) as { owner_id: string } | undefined;
    notebookStmt.close();

    if (!notebookRow) {
      return res.status(404).json({ error: 'Notebook not found' });
    }

    if (notebookRow.owner_id !== user.id) {
      return res.status(403).json({ error: 'Not authorized to create schedules for this notebook' });
    }

    const id = uuidv4();
    const now = new Date().toISOString();
    const nextRunAt = computeNextRunAt(interval);

    const stmt = db.prepare(
      'INSERT INTO scheduled_queries (id, notebook_id, query, interval, next_run_at, last_run_at, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    stmt.run(id, notebookId, query, interval, nextRunAt, null, 'active', user.id, now);
    stmt.close();

    const newStmt = db.prepare('SELECT * FROM scheduled_queries WHERE id = ?');
    const schedule = newStmt.get(id);
    newStmt.close();

    res.status(201).json(schedule);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    logger.error('Failed to create schedule', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/notebooks/:id/schedules', async (req: AuthenticatedSchedulesRequest, res: Response) => {
  try {
    const user = getAuthUserSchedules(req);
    const { id: notebookId } = req.params;

    const db = getDatabase();

    // Verify notebook exists and user has access
    const notebookStmt = db.prepare('SELECT owner_id FROM notebooks WHERE id = ?');
    const notebookRow = notebookStmt.get(notebookId) as { owner_id: string } | undefined;
    notebookStmt.close();

    if (!notebookRow) {
      return res.status(404).json({ error: 'Notebook not found' });
    }

    if (notebookRow.owner_id !== user.id) {
      return res.status(403).json({ error: 'Not authorized to view schedules for this notebook' });
    }

    const stmt = db.prepare('SELECT * FROM scheduled_queries WHERE notebook_id = ?');
    const schedules = stmt.all() as Record<string, unknown>[];
    stmt.close();

    res.json(schedules);
  } catch (error) {
    logger.error('Failed to list schedules', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/api/schedules/:id', async (req: AuthenticatedSchedulesRequest, res: Response) => {
  try {
    const user = getAuthUserSchedules(req);
    const { id } = req.params;
    const { status } = updateScheduleSchema.parse(req.body);

    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const db = getDatabase();

    // Verify schedule exists and user owns it
    const scheduleStmt = db.prepare('SELECT * FROM scheduled_queries WHERE id = ?');
    const scheduleRow = scheduleStmt.get(id) as Record<string, unknown> | undefined;
    scheduleStmt.close();

    if (!scheduleRow) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    if (scheduleRow.created_by !== user.id) {
      return res.status(403).json({ error: 'Not authorized to update this schedule' });
    }

    const updateStmt = db.prepare('UPDATE scheduled_queries SET status = ? WHERE id = ?');
    updateStmt.run(status, id);
    updateStmt.close();

    const updatedStmt = db.prepare('SELECT * FROM scheduled_queries WHERE id = ?');
    const updated = updatedStmt.get(id);
    updatedStmt.close();

    res.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    logger.error('Failed to update schedule', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/api/schedules/:id', async (req: AuthenticatedSchedulesRequest, res: Response) => {
  try {
    const user = getAuthUserSchedules(req);
    const { id } = req.params;

    const db = getDatabase();

    // Verify schedule exists and user owns it
    const scheduleStmt = db.prepare('SELECT * FROM scheduled_queries WHERE id = ?');
    const scheduleRow = scheduleStmt.get(id) as Record<string, unknown> | undefined;
    scheduleStmt.close();

    if (!scheduleRow) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    if (scheduleRow.created_by !== user.id) {
      return res.status(403).json({ error: 'Not authorized to delete this schedule' });
    }

    const deleteStmt = db.prepare('DELETE FROM scheduled_queries WHERE id = ?');
    deleteStmt.run(id);
    deleteStmt.close();

    res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete schedule', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function computeNextRunAt(interval: string): string {
  const now = new Date();

  if (interval === 'hourly') {
    now.setHours(now.getHours() + 1);
  } else if (interval === 'daily') {
    now.setDate(now.getDate() + 1);
  }

  return now.toISOString();
}

export { router as schedulesRouter };
