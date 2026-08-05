import { Router } from 'express';
import notebooksRouter from './notebooks';

const router = Router();

router.use('/api', notebooksRouter);

export default router;
