import { Router } from 'express';
import DashboardController from '../controllers/DashboardController';

const router = Router();
const dashboardController = new DashboardController();

// Dashboard data endpoints
router.get('/executive', dashboardController.getExecutiveDashboard);
router.get('/operational', dashboardController.getOperationalDashboard);
router.get('/full', dashboardController.getFullDashboard);
router.get('/custom/:id', dashboardController.getCustomDashboard);

// Project and user specific endpoints
router.get('/projects/:projectId', dashboardController.getProjectDetails);
router.get('/users/:userId/activity', dashboardController.getUserActivitySummary);

// Service health and monitoring endpoints
router.get('/health/services', dashboardController.getServiceHealth);

// Dashboard configuration endpoints
router.get('/configs', dashboardController.getDashboardConfigs);
router.post('/configs', dashboardController.createDashboardConfig);
router.put('/configs/:id', dashboardController.updateDashboardConfig);
router.delete('/configs/:id', dashboardController.deleteDashboardConfig);

export default router;