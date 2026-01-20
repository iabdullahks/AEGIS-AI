import { Router } from 'express';
import ActivityLogController from '../controllers/ActivityLogController';

const router = Router();
const activityLogController = new ActivityLogController();

// Activity log operations
router.post('/', activityLogController.createActivityLog);
router.get('/', activityLogController.getActivityLogs);
router.get('/recent', activityLogController.getRecentActivities);
router.get('/stats', activityLogController.getActivityStats);
router.get('/search', activityLogController.searchActivities);
router.get('/:id', activityLogController.getActivityLog);

// Entity-specific activity logs
router.get('/entity/:entityType/:entityId', activityLogController.getEntityActivityLogs);

// User-specific activity logs
router.get('/user/:userId', activityLogController.getUserActivityLogs);

// Correlation-based activity logs
router.get('/correlation/:correlationId', activityLogController.getActivitiesByCorrelationId);

// Maintenance operations
router.delete('/cleanup', activityLogController.deleteOldActivities);

export default router;