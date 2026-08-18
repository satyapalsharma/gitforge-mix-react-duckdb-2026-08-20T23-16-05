import { Router, Request, Response, NextFunction } from 'express';
import { getDatabase } from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import { AuthService } from './auth';
import { z } from 'zod';

export interface Notebook {
  id: string;
  title: string;
  content?: string;
  folderId?: string;
  ownerId: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

const router = Router();

function getAuthUser(req: AuthenticatedRequest): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7);
  const session = AuthService.validateSession(token);
  return session?.user?.id || null;
}

function checkNotebookAccess(anonymizedId: string, userId: string | null): { canAccess: boolean; isOwner: boolean } {
  const db = getDatabase();
  const stmt = db.prepare('SELECT owner_id, is_public FROM notebooks WHERE id = ?');
  const row = stmt.get(anonymizedId) as { owner_id: string; is_public: boolean } | undefined;
  stmt.close();

  if (!row) {
    return { canAccess: false, isOwner: false };
  }

  const isOwner = row.owner_id === userId;
  if (isOwner) {
    return { canAccess: true, isOwner: true };
  }

  if (row.is_public) {
    return { canAccess: true, isOwner: false };
  }

  if (!userId) {
    return { canAccess: false, isOwner: false };
  }

  const inviteStmt = db.prepare('SELECT id FROM notebook_invites WHERE notebook_id = ? AND user_id = ?');
  const invite = inviteStmt.get(anonymizedId, userId);
  inviteStmt.close();

  return { canAccess: !!invite, isOwner: false };
}

router.get('/notebooks/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUser(req);
  const { id } = req.params;

  const access = checkNotebookAccess(id, userId);
  if (!access.canAccess) {
    return res.status(403).json({ error: 'Not authorized' });
  }

  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM notebooks WHERE id = ?');
  const row = stmt.get(id) as Notebook | undefined;
  stmt.close();

  if (!row) {
    return res.status(404).json({ error: 'Notebook not found' });
  }

  res.json(row);
});

router.get('/notebooks', async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUser(req);
  const db = getDatabase();

  let notebooks: Notebook[];
  if (!userId) {
    const stmt = db.prepare('SELECT * FROM notebooks WHERE is_public = TRUE');
    const rows = stmt.all() as Notebook[];
    stmt.close();
    notebooks = rows;
  } else {
    const stmt = db.prepare('SELECT * FROM notebooks WHERE owner_id = ? OR is_public = TRUE');
    const rows = stmt.all(userId) as Notebook[];
    stmt.close();
    notebooks = rows;
  }

  res.json(notebooks);
});

router.patch('/notebooks/:id/access', async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUser(req);
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id } = req.params;
  const schema = z.object({ isPublic: z.boolean() });
  const { isPublic } = schema.parse(req.body);

  const db = getDatabase();
  const stmt = db.prepare('SELECT owner_id FROM notebooks WHERE id = ?');
  const row = stmt.get(id) as { owner_id: string } | undefined;
  stmt.close();

  if (!row || row.owner_id !== userId) {
    return res.status(403).json({ error: 'Not authorized' });
  }

  const updateStmt = db.prepare('UPDATE notebooks SET is_public = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
  updateStmt.run(isPublic, id);
  updateStmt.close();

  const updatedStmt = db.prepare('SELECT * FROM notebooks WHERE id = ?');
  const updated = updatedStmt.get(id) as Notebook;
  updatedStmt.close();

  res.json(updated);
});

router.post('/notebooks', async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUser(req);
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const schema = z.object({
    title: z.string().min(1),
    content: z.string().optional(),
    folderId: z.string().optional(),
  });
  const { title, content, folderId } = schema.parse(req.body);

  const id = uuidv4();
  const db = getDatabase();
  const stmt = db.prepare(
    'INSERT INTO notebooks (id, title, content, folder_id, owner_id, is_public) VALUES (?, ?, ?, ?, ?, ?)'
  );
  stmt.run(id, title, content || '', folderId || null, userId, true);
  stmt.close();

  const newStmt = db.prepare('SELECT * FROM notebooks WHERE id = ?');
  const notebook = newStmt.get(id) as Notebook;
  newStmt.close();

  res.status(201).json(notebook);
});

router.put('/notebooks/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUser(req);
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id } = req.params;
  const schema = z.object({
    title: z.string().min(1),
    content: z.string().optional(),
    folderId: z.string().optional(),
  });
  const { title, content, folderId } = schema.parse(req.body);

  const db = getDatabase();
  const stmt = db.prepare('SELECT owner_id FROM notebooks WHERE id = ?');
  const row = stmt.get(id) as { owner_id: string } | undefined;
  stmt.close();

  if (!row || row.owner_id !== userId) {
    return res.status(403).json({ error: 'Not authorized' });
  }

  const updateStmt = db.prepare(
    'UPDATE notebooks SET title = ?, content = ?, folder_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  );
  updateStmt.run(title, content || '', folderId || null, id);
  updateStmt.close();

  const updatedStmt = db.prepare('SELECT * FROM notebooks WHERE id = ?');
  const notebook = updatedStmt.get(id) as Notebook;
  updatedStmt.close();

  res.json(notebook);
});

router.delete('/notebooks/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUser(req);
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id } = req.params;
  const db = getDatabase();
  const stmt = db.prepare('SELECT owner_id FROM notebooks WHERE id = ?');
  const row = stmt.get(id) as { owner_id: string } | undefined;
  stmt.close();

  if (!row || row.owner_id !== userId) {
    return res.status(403).json({ error: 'Not authorized' });
  }

  const deleteStmt = db.prepare('DELETE FROM notebooks WHERE id = ?');
  deleteStmt.run(id);
  deleteStmt.close();

  res.status(204).send();
});

export const notebooksRouter = router;
