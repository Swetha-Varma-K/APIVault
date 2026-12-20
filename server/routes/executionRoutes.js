import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { executeRequest } from '../controllers/executionController.js';

const router = Router();

const executionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many API execution requests. Please wait a minute before trying again.',
  },
});

router.post('/', executionLimiter, executeRequest);

export default router;
