import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';
import { loginRateLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/register-owner', loginRateLimiter, AuthController.registerOwner);
router.post('/login', loginRateLimiter, AuthController.login);
router.post('/logout', AuthController.logout);
router.put('/change-password', requireAuth, AuthController.changePassword);
router.get('/me', requireAuth, AuthController.me);

export default router;
