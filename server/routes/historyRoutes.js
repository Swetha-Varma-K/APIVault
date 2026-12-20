import { Router } from 'express';
import { getHistory, clearHistory } from '../controllers/historyController.js';

const router = Router();

router.get('/', getHistory);
router.delete('/', clearHistory);

export default router;
