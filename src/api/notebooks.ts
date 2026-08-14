import { Router, Request, Response } from 'express';
import { QueryHistoryModel } from '../models/QueryHistory';

const router = Router();

function getAuthUser(req: Request): { id: string; email: string } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  
  const token = authHeader.split(' ')[1];
  if (!token) return null;
  
  // Import AuthService dynamically to avoid circular deps
  const { AuthService } = require('../services/auth');
  const session = AuthService.validateSession(token);
  
  if (!session) return null;
  return { id: session.user.id, email: session.user.email };
}

// GET /api/notebooks
router.get('/notebooks', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would fetch notebooks from database
  res.json([]);
});

// GET /api/notebooks/:id
router.get('/notebooks/:id', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would fetch single notebook
  res.json({ id: req.params.id, title: 'Notebook' });
});

// POST /api/notebooks
router.post('/notebooks', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { title } = req.body;
  const id = crypto.randomUUID();
  
  // Implementation would save to database
  res.status(201).json({ id, title, content: '' });
});

// PATCH /api/notebooks/:id
router.patch('/notebooks/:id', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { title, content, tags } = req.body;
  // Implementation would update notebook
  res.json({ id: req.params.id, title, content, tags });
});

// DELETE /api/notebooks/:id
router.delete('/notebooks/:id', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would delete notebook
  res.json({ success: true });
});

// POST /api/notebooks/:id/query - Execute SQL query and log to history
router.post('/notebooks/:id/query', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const notebookId = req.params.id;
  const { query } = req.body;

  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: 'Query is required' });
  }

  try {
    // Execute query using DuckDB or similar
    // This is a placeholder - actual implementation would use the query engine
    const { QueryModel } = require('../models/Query');
    const queryModel = new QueryModel();
    const queryResult = queryModel.execute(notebookId, query);

    // Log to history (async, don't block response)
    const historyModel = new QueryHistoryModel();
    historyModel.create({
      notebookId,
      userId: user.id,
      queryText: query,
      executedAt: new Date().toISOString(),
      resultReference: queryResult ? `result_${Date.now()}` : undefined,
    }).catch((err: Error) => {
      console.error('Failed to log query history:', err);
    });

    res.json({ result: queryResult });
  } catch (err) {
    // Log failed query
    const historyModel = new QueryHistoryModel();
    historyModel.create({
      notebookId,
      userId: user.id,
      queryText: query,
      executedAt: new Date().toISOString(),
    }).catch((logErr: Error) => {
      console.error('Failed to log query history:', logErr);
    });

    res.status(400).json({ 
      error: err instanceof Error ? err.message : 'Query execution failed' 
    });
  }
});

// GET /api/notebooks/:id/tags
router.get('/notebooks/:id/tags', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would fetch tags
  res.json([]);
});

// PATCH /api/notebooks/:id/tags
router.patch('/notebooks/:id/tags', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { tags } = req.body;
  // Implementation would update tags
  res.json({ tags });
});

// POST /api/notebooks/:id/favorite
router.post('/notebooks/:id/favorite', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would toggle favorite
  res.json({ isFavorite: true });
});

// POST /api/notebooks/:id/archive
router.post('/notebooks/:id/archive', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would toggle archive
  res.json({ isArchived: true });
});

// DELETE /api/notebooks/:id/move
router.delete('/notebooks/:id/move', (req: Request, res: Response) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Implementation would move notebook
  res.json({ success: true });
});

export default router;
