import { Router } from 'express';
import { FinanceController } from '../controllers/financeController';
import { requireAuth, requirePermission } from '../middleware/authMiddleware';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';

const router = Router();

router.use(requireAuth);
router.use(enforceTenantIsolation);

router.get('/summary', requirePermission('finance.view'), FinanceController.getSummary);
router.get('/expense-categories', requirePermission('finance.view'), FinanceController.listExpenseCategories);
router.post('/expense-categories', requirePermission('finance.manage'), FinanceController.createExpenseCategory);
router.get('/expenses', requirePermission('finance.view'), FinanceController.listExpenses);
router.post('/expenses', requirePermission('finance.manage'), FinanceController.createExpense);

export default router;
