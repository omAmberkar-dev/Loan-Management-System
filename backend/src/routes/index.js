import { Router } from 'express';
import healthRoutes from './healthRoutes.js';

// Every feature router is mounted here under /api. Add new ones on their own line.
const router = Router();

router.use('/health', healthRoutes);

export default router;
