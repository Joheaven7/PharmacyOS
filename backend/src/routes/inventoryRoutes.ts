import { Router } from 'express';
import { InventoryController } from '../controllers/inventoryController';
import { requireAuth, requirePermission } from '../middleware/authMiddleware';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';

const router = Router();

router.use(requireAuth);
router.use(enforceTenantIsolation);

router.get('/', requirePermission('inventory.view'), InventoryController.getSummary);
router.get('/expiry', requirePermission('inventory.view'), InventoryController.getExpiryOverview);
router.get('/medicines/:medicineId/batches', requirePermission('inventory.view'), InventoryController.getBatches);
router.get('/movements', requirePermission('inventory.view'), InventoryController.getMovements);
router.post('/receive', requirePermission('inventory.receive'), InventoryController.receiveStock);
router.post('/adjust', requirePermission('inventory.adjust'), InventoryController.adjustStock);
router.post('/batches/:batchId/quarantine', requirePermission('inventory.adjust'), InventoryController.quarantineBatch);
router.post('/batches/:batchId/recall', requirePermission('inventory.adjust'), InventoryController.recallBatch);
router.post('/batches/:batchId/count', requirePermission('inventory.adjust'), InventoryController.recordPhysicalCount);

export default router;
