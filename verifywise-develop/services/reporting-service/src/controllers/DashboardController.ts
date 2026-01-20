import { Request, Response } from 'express';
import { DashboardService } from '../services/DashboardService';
import { asyncHandler } from '../middleware/errorHandler';
import { serviceHealthMonitor } from '../utils/serviceClients';
import logger from '../utils/logger';

export class DashboardController {
  private dashboardService: DashboardService;

  constructor() {
    this.dashboardService = new DashboardService();
  }

  getExecutiveDashboard = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Getting executive dashboard data');

    const dashboardData = await this.dashboardService.getExecutiveDashboard();

    res.status(200).json({
      status: 'success',
      data: dashboardData,
    });
  });

  getOperationalDashboard = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Getting operational dashboard data');

    const dashboardData = await this.dashboardService.getOperationalDashboard();

    res.status(200).json({
      status: 'success',
      data: dashboardData,
    });
  });

  getFullDashboard = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Getting full dashboard data');

    const dashboardData = await this.dashboardService.getFullDashboardData();

    res.status(200).json({
      status: 'success',
      data: dashboardData,
    });
  });

  getProjectDetails = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = req.params;
    logger.info(`Getting project details for ${projectId}`);

    const projectDetails = await this.dashboardService.getProjectDetails(projectId);

    if (!projectDetails) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found',
      });
    }

    res.status(200).json({
      status: 'success',
      data: projectDetails,
    });
  });

  getUserActivitySummary = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    logger.info(`Getting user activity summary for ${userId}`);

    const activitySummary = await this.dashboardService.getUserActivitySummary(userId);

    res.status(200).json({
      status: 'success',
      data: activitySummary,
    });
  });

  getServiceHealth = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Getting service health status');

    const serviceHealth = {
      services: serviceHealthMonitor.getAllServiceHealth(),
      circuitBreakers: serviceHealthMonitor.getCircuitBreakerStates(),
      cacheStats: serviceHealthMonitor.getCacheStatistics(),
    };

    res.status(200).json({
      status: 'success',
      data: serviceHealth,
    });
  });

  getCustomDashboard = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Getting custom dashboard: ${id}`);

    const dashboardData = await this.dashboardService.getCustomDashboard(id);

    res.status(200).json({
      status: 'success',
      data: dashboardData,
    });
  });

  getDashboardConfigs = asyncHandler(async (req: Request, res: Response) => {
    const { userId, roleId } = req.query;
    logger.info('Getting dashboard configurations');

    const configs = await this.dashboardService.getDashboardConfigs(
      userId as string,
      roleId as string
    );

    res.status(200).json({
      status: 'success',
      data: configs,
    });
  });

  createDashboardConfig = asyncHandler(async (req: Request, res: Response) => {
    const {
      name,
      description,
      type,
      userId,
      roleId,
      widgets,
      layout,
      refreshInterval,
      permissions,
    } = req.body;

    logger.info(`Creating dashboard configuration: ${name}`);

    const { DashboardConfig } = require('../models');

    const dashboardConfig = await DashboardConfig.create({
      name,
      description,
      type,
      userId,
      roleId,
      widgets: widgets || [],
      layout: layout || {
        columns: 12,
        rows: 10,
        gridSize: 20,
      },
      refreshInterval: refreshInterval || 300,
      permissions: permissions || [],
      isDefault: false,
      isActive: true,
    });

    res.status(201).json({
      status: 'success',
      data: dashboardConfig,
    });
  });

  updateDashboardConfig = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updateData = req.body;

    logger.info(`Updating dashboard configuration: ${id}`);

    const { DashboardConfig } = require('../models');

    const dashboardConfig = await DashboardConfig.findByPk(id);
    if (!dashboardConfig) {
      return res.status(404).json({
        status: 'error',
        message: 'Dashboard configuration not found',
      });
    }

    await dashboardConfig.update(updateData);

    res.status(200).json({
      status: 'success',
      data: dashboardConfig,
    });
  });

  deleteDashboardConfig = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    logger.info(`Deleting dashboard configuration: ${id}`);

    const { DashboardConfig } = require('../models');

    const dashboardConfig = await DashboardConfig.findByPk(id);
    if (!dashboardConfig) {
      return res.status(404).json({
        status: 'error',
        message: 'Dashboard configuration not found',
      });
    }

    await dashboardConfig.destroy();

    res.status(204).send();
  });
}

export default DashboardController;