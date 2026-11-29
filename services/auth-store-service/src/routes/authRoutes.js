import express from 'express';
import { signupUser, loginUser, getCurrentUser } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.post('/signup', signupUser);
router.post('/login', loginUser);
router.get('/me', requireAuth, getCurrentUser);

export default router;
