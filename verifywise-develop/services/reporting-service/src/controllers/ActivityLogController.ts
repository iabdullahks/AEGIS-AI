import { Request, Response } from 'express';
import { ActivityLogService, CreateActivityLogRequest } from '../services/ActivityLogService';
import { ActivityLogFilter } from '../types/reporting';
import { asyncHandler } from '../middleware/errorHandler';
import logger from '../utils/logger';

export class ActivityLogController {
  private activityLogService: ActivityLogService;

  constructor() {
    this.activityLogService = new ActivityLogService();
  }

  createActivityLog = asyncHandler(async (req: Request, res: Response) => {
    const logRequest: CreateActivityLogRequest = {
      entityType: req.body.entityType,
      entityId: req.body.entityId,
      entityName: req.body.entityName,
      action: req.body.action,
      userId: req.body.userId,
      userName: req.body.userName,
      userEmail: req.body.userEmail,
      description: req.body.description,
      changes: req.body.changes,
      metadata: req.body.metadata,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      sessionId: req.body.sessionId,
      correlationId: req.body.correlationId,
    };

    logger.info(`Creating activity log: ${logRequest.action} on ${logRequest.entityType}`);

    const activityLog = await this.activityLogService.logActivity(logRequest);

    res.status(201).json({
      status: 'success',
      data: activityLog,
    });
  });

  getActivityLogs = asyncHandler(async (req: Request, res: Response) => {
    const filter: ActivityLogFilter = {
      entityType: req.query.entityType as string,
      entityId: req.query.entityId as string,
      userId: req.query.userId as string,
      action: req.query.action as any,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
    };

    if (req.query.startDate && req.query.endDate) {
      filter.dateRange = {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
    }

    logger.info('Getting activity logs with filter:', filter);

    const result = await this.activityLogService.getActivityLogs(filter);

    res.status(200).json({
      status: 'success',
      data: result.logs,
      pagination: {
        total: result.total,
        limit: filter.limit || 100,
        offset: filter.offset || 0,
      },
    });
  });

  getActivityLog = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Getting activity log: ${id}`);

    const activityLog = await this.activityLogService.getActivityLog(id);
    if (!activityLog) {
      return res.status(404).json({
        status: 'error',
        message: 'Activity log not found',
      });
    }

    res.status(200).json({
      status: 'success',
      data: activityLog,
    });
  });

  getEntityActivityLogs = asyncHandler(async (req: Request, res: Response) => {
    const { entityType, entityId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

    logger.info(`Getting activity logs for ${entityType}:${entityId}`);

    const logs = await this.activityLogService.getEntityActivityLogs(entityType, entityId, limit);

    res.status(200).json({
      status: 'success',
      data: logs,
    });
  });

  getUserActivityLogs = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

    logger.info(`Getting activity logs for user: ${userId}`);

    const logs = await this.activityLogService.getUserActivityLogs(userId, limit);

    res.status(200).json({
      status: 'success',
      data: logs,
    });
  });

  getRecentActivities = asyncHandler(async (req: Request, res: Response) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

    logger.info('Getting recent activities');

    const logs = await this.activityLogService.getRecentActivities(limit);

    res.status(200).json({
      status: 'success',
      data: logs,
    });
  });

  getActivityStats = asyncHandler(async (req: Request, res: Response) => {
    let dateRange;
    if (req.query.startDate && req.query.endDate) {
      dateRange = {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
    }

    logger.info('Getting activity statistics');

    const stats = await this.activityLogService.getActivityStats(dateRange);

    res.status(200).json({
      status: 'success',
      data: stats,
    });
  });

  searchActivities = asyncHandler(async (req: Request, res: Response) => {
    const { q: searchTerm } = req.query;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

    if (!searchTerm) {
      return res.status(400).json({
        status: 'error',
        message: 'Search term is required',
      });
    }

    logger.info(`Searching activities for: ${searchTerm}`);

    const logs = await this.activityLogService.searchActivities(searchTerm as string, limit);

    res.status(200).json({
      status: 'success',
      data: logs,
    });
  });

  getActivitiesByCorrelationId = asyncHandler(async (req: Request, res: Response) => {
    const { correlationId } = req.params;

    logger.info(`Getting activities for correlation ID: ${correlationId}`);

    const logs = await this.activityLogService.getActivitiesByCorrelationId(correlationId);

    res.status(200).json({
      status: 'success',
      data: logs,
    });
  });

  deleteOldActivities = asyncHandler(async (req: Request, res: Response) => {
    const olderThanDays = req.body.olderThanDays || 90;

    logger.info(`Deleting activities older than ${olderThanDays} days`);

    const deletedCount = await this.activityLogService.deleteOldActivities(olderThanDays);

    res.status(200).json({
      status: 'success',
      data: {
        deletedCount,
        message: `Deleted ${deletedCount} activity logs older than ${olderThanDays} days`,
      },
    });
  });
}

export default ActivityLogController;