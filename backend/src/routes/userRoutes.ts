import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { requireAuth, requirePermission, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('users.view'), UserController.listUsers);
router.get('/roles', requirePermission('users.view'), UserController.getRoles);
router.get('/permissions', requirePermission('users.view'), UserController.listPermissions);
router.post('/roles', requirePermission('users.manage'), requireRole('OWNER'), UserController.createRole);
router.put('/roles/:id/permissions', requirePermission('users.manage'), requireRole('OWNER'), UserController.updateRolePermissions);
router.post('/', requirePermission('users.manage'), requireRole('OWNER', 'MANAGER'), UserController.createStaffUser);
router.patch('/:id/status', requirePermission('users.manage'), requireRole('OWNER', 'MANAGER'), UserController.updateUserStatus);
router.patch('/:id/roles', requirePermission('users.manage'), requireRole('OWNER', 'MANAGER'), UserController.updateUserRole);

export default router;
