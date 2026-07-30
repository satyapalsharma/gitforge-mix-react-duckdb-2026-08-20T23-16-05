import { Router } from 'express';
import favoriteRouter from './[id]/favorite';

const router = Router();

router.use('/:id/favorite', favoriteRouter);

export default router;
