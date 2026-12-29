import { Router } from 'express';
import { PurchaseController } from '../controllers/purchaseController';
import { requireAuth, requirePermission } from '../middleware/authMiddleware';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';

const router = Router();

router.use(requireAuth);
router.use(enforceTenantIsolation);

router.get('/', requirePermission('purchases.view'), PurchaseController.listPurchases);
router.post('/', requirePermission('purchases.create'), PurchaseController.createPurchase);
router.post('/draft', requirePermission('purchases.create'), PurchaseController.createPurchaseDraft);
router.get('/:id', requirePermission('purchases.view'), PurchaseController.getPurchaseById);
router.post('/:id/submit', requirePermission('purchases.create'), PurchaseController.submitPurchase);
router.post('/:id/receive', requirePermission('purchases.create'), PurchaseController.receivePurchase);
router.post('/:id/receive-partial', requirePermission('purchases.create'), PurchaseController.receivePurchasePartial);
router.post('/:id/payments', requirePermission('finance.manage'), PurchaseController.recordPayment);
router.post('/:id/cancel', requirePermission('purchases.create'), PurchaseController.cancelPurchase);

export default router;
