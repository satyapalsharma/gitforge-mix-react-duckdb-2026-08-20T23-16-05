import { Router } from 'express';
import { toggleFavorite } from '../../../lib/notebooks';
import { authenticateUser } from '../../../middleware/auth';

const router = Router();

router.patch('/:id/favorite', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const notebook = await toggleFavorite(id);

    if (!notebook) {
      return res.status(404).json({ error: 'Notebook not found' });
    }

    return res.json(notebook);
  } catch (error) {
    console.error('Error toggling favorite:', error);
    return res.status(500).json({ error: 'Failed to toggle favorite' });
  }
});

export default router;
