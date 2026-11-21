import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { requireAuth, requirePermission, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('users.view'), UserController.listUsers);
router.get('/roles', requirePermission('users.view'), UserController.getRoles);
router.post('/', requirePermission('users.manage'), requireRole('OWNER', 'MANAGER'), UserController.createStaffUser);
router.patch('/:id/status', requirePermission('users.manage'), requireRole('OWNER', 'MANAGER'), UserController.updateUserStatus);

export default router;
