import { Router, Request, Response } from 'express';
import { QueryHistoryModel } from '../models/QueryHistory';

const router = Router();

function getAuthUser(req: Request): { id: string } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  
  const token = authHeader.split(' ')[1];
  if (!token) return null;
  
  // Import AuthService dynamically to avoid circular deps
  const { AuthService } = require('../services/auth');
  const session = AuthService.validateSession(token);
  
  if (!session) return null;
  return { id: session.user.id };
}

// GET /api/notebooks/:notebookId/query-history
router.get('/notebooks/:notebookId/query-history', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const notebookId = req.params.notebookId;
  const limit = parseInt(req.query.limit as string) || 100;

  try {
    const model = new QueryHistoryModel();
    const history = model.findByNotebookId(notebookId, user.id, limit);
    res.json(history);
  } catch (error) {
    console.error('Failed to fetch query history:', error);
    res.status(500).json({ error: 'Failed to fetch query history' });
  }
});

// POST /api/notebooks/:notebookId/query-history
router.post('/notebooks/:notebookId/query-history', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const notebookId = req.params.notebookId;
  const { queryText, resultReference } = req.body;

  if (!queryText || typeof queryText !== 'string') {
    return res.status(400).json({ error: 'Query text is required' });
  }

  try {
    const model = new QueryHistoryModel();
    const entry = model.create({
      notebookId,
      userId: user.id,
      queryText,
      executedAt: new Date().toISOString(),
      resultReference,
    });
    res.status(201).json(entry);
  } catch (error) {
    console.error('Failed to save query history:', error);
    res.status(500).json({ error: 'Failed to save query history' });
  }
});

// DELETE /api/notebooks/:notebookId/query-history
router.delete('/notebooks/:notebookId/query-history', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const notebookId = req.params.notebookId;

  try {
    const model = new QueryHistoryModel();
    model.deleteByNotebookId(notebookId, user.id);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to clear query history:', error);
    res.status(500).json({ error: 'Failed to clear query history' });
  }
});

export default router;
