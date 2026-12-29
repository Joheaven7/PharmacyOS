import { Router } from 'express';
import { PlatformController } from '../controllers/platformController';
import { PharmacyRegistrationController } from '../controllers/pharmacyRegistrationController';
import { requireAuth, requirePlatformRole } from '../middleware/authMiddleware';

const router = Router();

// Strict platform-level authorization boundary — NO pharmacy OWNER access allowed!
router.use(requireAuth);

// Read-only routes accessible to both Super Admin & Support
router.get('/overview', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PlatformController.getOverview);
router.get('/pharmacies', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PlatformController.listPharmacies);
router.get('/pharmacies/:id', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PlatformController.getPharmacyById);
router.post('/pharmacies', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.createPharmacy);
router.put('/pharmacies/:id', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.updatePharmacy);
router.patch('/pharmacies/:id', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.updatePharmacy);
router.get('/users', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PlatformController.listUsers);
router.get('/audit-logs', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PlatformController.listAuditLogs);
router.get('/demos', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PlatformController.listDemoPharmacies);

// Registration Approval Workflow routes
router.get('/registration-requests', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PharmacyRegistrationController.list);
router.get('/registration-requests/:id', requirePlatformRole('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'), PharmacyRegistrationController.getById);
router.post('/registration-requests/:id/approve', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PharmacyRegistrationController.approve);
router.post('/registration-requests/:id/reject', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PharmacyRegistrationController.reject);
router.post('/registration-requests/:id/request-info', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PharmacyRegistrationController.requestInfo);

// Mutating / destructive routes restricted strictly to PLATFORM_SUPER_ADMIN
router.patch('/pharmacies/:id/status', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.updatePharmacyStatus);
router.delete('/pharmacies/:id', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.deletePharmacy);
router.patch('/users/:id/status', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.updateUserStatus);
router.patch('/users/:id/platform-role', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.updateUserPlatformRole);
router.post('/users/:id/revoke-sessions', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.revokeUserSessions);
router.post('/users/:id/reset-password', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.resetUserPassword);
router.post('/demos/:id/reset', requirePlatformRole('PLATFORM_SUPER_ADMIN'), PlatformController.resetDemoPharmacy);

export default router;
