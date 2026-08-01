import { Router, Request, Response } from 'express';
import {
  createNotebook,
  getNotebookById,
  renameNotebook,
  archiveNotebook,
  unarchiveNotebook,
  deleteNotebook,
  moveNotebook,
  listNotebooks,
} from '@/lib/notebooks';
import { AppError } from '@/lib/errors';

const router = Router();

// GET /api/notebooks
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const includeArchived = req.query.includeArchived === 'true';
    const parentFolderId = req.query.parentFolderId as string | undefined;

    const notebooks = await listNotebooks(userId, includeArchived, parentFolderId);
    res.json(notebooks);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch notebooks';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// GET /api/notebooks/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    const notebook = await getNotebookById(id);

    if (!notebook) {
      return res.status(404).json({ error: 'Notebook not found' });
    }

    if (notebook.ownerId !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    res.json(notebook);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// POST /api/notebooks
router.post('/', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { title, parentFolderId } = req.body;

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'Title is required' });
    }

    const notebook = await createNotebook(userId, title, parentFolderId);
    res.status(201).json(notebook);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// PATCH /api/notebooks/:id
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    const { title } = req.body;

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'Title is required' });
    }

    await renameNotebook(id, title);
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to rename notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// POST /api/notebooks/:id/archive
router.post('/:id/archive', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    await archiveNotebook(id);
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to archive notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// POST /api/notebooks/:id/unarchive
router.post('/:id/unarchive', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    await unarchiveNotebook(id);
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to unarchive notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// POST /api/notebooks/:id/move
router.post('/:id/move', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    const { parentFolderId } = req.body;

    await moveNotebook(id, parentFolderId ?? null);
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to move notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

// DELETE /api/notebooks/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;
    await deleteNotebook(id);
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete notebook';
    const status = error instanceof AppError ? (error as any).statusCode || 500 : 500;
    res.status(status).json({ error: message });
  }
});

export default router;
