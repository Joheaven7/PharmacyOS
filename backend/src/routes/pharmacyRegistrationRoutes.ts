import { Router } from 'express';
import { PharmacyRegistrationController } from '../controllers/pharmacyRegistrationController';
import { loginRateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Public self-registration endpoints (rate-limited, no authentication required)
router.post('/', loginRateLimiter, PharmacyRegistrationController.submit);
router.get('/status', loginRateLimiter, PharmacyRegistrationController.checkStatus);

export default router;
