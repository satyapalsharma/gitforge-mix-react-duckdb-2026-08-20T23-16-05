import { Router } from 'express';
import notebooksRouter from './notebooks';
import commentsRouter from '@/server/routes/comments';

const router = Router();

router.use('/api', notebooksRouter);
router.use('/api', commentsRouter);

export default router;
