import { Router } from 'express';
import ReportController from '../controllers/ReportController';

const router = Router();
const reportController = new ReportController();

// Report CRUD operations
router.post('/', reportController.createReport);
router.get('/', reportController.getReports);
router.get('/stats', reportController.getReportStats);
router.get('/:id', reportController.getReport);
router.put('/:id', reportController.updateReport);
router.delete('/:id', reportController.deleteReport);

// Report actions
router.post('/:id/cancel', reportController.cancelReport);
router.post('/:id/retry', reportController.retryReport);
router.get('/:id/download', reportController.downloadReport);

export default router;