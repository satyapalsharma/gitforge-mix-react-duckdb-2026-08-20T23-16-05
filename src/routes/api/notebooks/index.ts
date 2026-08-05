import { Router } from 'express';
import notebookRoutes from './notebooks';

const router = Router();

router.use('/notebooks', notebookRoutes);

export default router;
