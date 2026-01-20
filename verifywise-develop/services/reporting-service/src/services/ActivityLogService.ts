import { Op } from 'sequelize';
import { ActivityLog } from '../models';
import { ActivityAction, ActivityLogFilter } from '../types/reporting';
import logger from '../utils/logger';

export interface CreateActivityLogRequest {
  entityType: string;
  entityId: string;
  entityName?: string;
  action: ActivityAction;
  userId: string;
  userName?: string;
  userEmail?: string;
  description?: string;
  changes?: Record<string, any>;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  correlationId?: string;
}

export interface CreateActivityLogFromEventRequest {
  eventId: string;
  eventType: string;
  source: string;
  entityType: string;
  entityId: string | null;
  action: string;
  userId: string | null;
  timestamp: Date;
  correlationId: string;
  changes?: Record<string, any> | null;
  metadata?: Record<string, any>;
}

export interface ActivityLogStats {
  totalActivities: number;
  recentActivities: number;
  topUsers: Array<{ userId: string; userName?: string; count: number }>;
  topActions: Array<{ action: ActivityAction; count: number }>;
  topEntityTypes: Array<{ entityType: string; count: number }>;
}

export class ActivityLogService {
  async logActivity(request: CreateActivityLogRequest): Promise<ActivityLog> {
    try {
      logger.debug(`Logging activity: ${request.action} on ${request.entityType}:${request.entityId}`);

      const activityLog = await ActivityLog.create({
        entityType: request.entityType,
        entityId: request.entityId,
        entityName: request.entityName,
        action: request.action,
        userId: request.userId,
        userName: request.userName,
        userEmail: request.userEmail,
        description: request.description,
        changes: request.changes,
        metadata: request.metadata,
        ipAddress: request.ipAddress,
        userAgent: request.userAgent,
        sessionId: request.sessionId,
        correlationId: request.correlationId,
        timestamp: new Date(),
      });

      return activityLog;
    } catch (error) {
      logger.error('Failed to log activity:', error);
      throw error;
    }
  }

  async createActivityLog(request: CreateActivityLogFromEventRequest): Promise<ActivityLog> {
    try {
      logger.debug(`Creating activity log from event: ${request.eventType} on ${request.entityType}:${request.entityId}`);

      const activityLog = await ActivityLog.create({
        entityType: request.entityType,
        entityId: request.entityId || 'unknown',
        entityName: undefined, // Will be populated by background job if needed
        action: request.action as ActivityAction,
        userId: request.userId || 'system',
        userName: undefined, // Will be populated by background job if needed
        userEmail: undefined, // Will be populated by background job if needed
        description: `Event: ${request.eventType} from ${request.source}`,
        changes: request.changes || undefined,
        metadata: {
          ...request.metadata,
          eventId: request.eventId,
          eventType: request.eventType,
          source: request.source,
        },
        ipAddress: undefined,
        userAgent: undefined,
        sessionId: undefined,
        correlationId: request.correlationId,
        timestamp: request.timestamp,
      });

      return activityLog;
    } catch (error) {
      logger.error('Failed to create activity log from event:', error);
      throw error;
    }
  }

  async getActivityLogs(filter: ActivityLogFilter = {}): Promise<{ logs: ActivityLog[]; total: number }> {
    try {
      const where: any = {};

      if (filter.entityType) {
        where.entityType = filter.entityType;
      }

      if (filter.entityId) {
        where.entityId = filter.entityId;
      }

      if (filter.userId) {
        where.userId = filter.userId;
      }

      if (filter.action) {
        where.action = filter.action;
      }

      if (filter.dateRange) {
        where.timestamp = {
          [Op.between]: [
            new Date(filter.dateRange.startDate),
            new Date(filter.dateRange.endDate),
          ],
        };
      }

      const { count, rows } = await ActivityLog.findAndCountAll({
        where,
        order: [['timestamp', 'DESC']],
        limit: filter.limit || 100,
        offset: filter.offset || 0,
      });

      return {
        logs: rows,
        total: count,
      };
    } catch (error) {
      logger.error('Failed to get activity logs:', error);
      throw error;
    }
  }

  async getActivityLog(logId: string): Promise<ActivityLog | null> {
    try {
      return await ActivityLog.findByPk(logId);
    } catch (error) {
      logger.error(`Failed to get activity log ${logId}:`, error);
      throw error;
    }
  }

  async getEntityActivityLogs(entityType: string, entityId: string, limit: number = 50): Promise<ActivityLog[]> {
    try {
      return await ActivityLog.findAll({
        where: {
          entityType,
          entityId,
        },
        order: [['timestamp', 'DESC']],
        limit,
      });
    } catch (error) {
      logger.error(`Failed to get activity logs for ${entityType}:${entityId}:`, error);
      throw error;
    }
  }

  async getUserActivityLogs(userId: string, limit: number = 50): Promise<ActivityLog[]> {
    try {
      return await ActivityLog.findAll({
        where: {
          userId,
        },
        order: [['timestamp', 'DESC']],
        limit,
      });
    } catch (error) {
      logger.error(`Failed to get activity logs for user ${userId}:`, error);
      throw error;
    }
  }

  async getRecentActivities(limit: number = 20): Promise<ActivityLog[]> {
    try {
      return await ActivityLog.findAll({
        order: [['timestamp', 'DESC']],
        limit,
      });
    } catch (error) {
      logger.error('Failed to get recent activities:', error);
      throw error;
    }
  }

  async getActivityStats(dateRange?: { startDate: string; endDate: string }): Promise<ActivityLogStats> {
    try {
      const where: any = {};

      if (dateRange) {
        where.timestamp = {
          [Op.between]: [
            new Date(dateRange.startDate),
            new Date(dateRange.endDate),
          ],
        };
      }

      const [
        totalActivities,
        recentActivities,
        userStats,
        actionStats,
        entityTypeStats,
      ] = await Promise.all([
        ActivityLog.count({ where }),
        ActivityLog.count({
          where: {
            ...where,
            timestamp: {
              [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
            },
          },
        }),
        this.getUserStats(where),
        this.getActionStats(where),
        this.getEntityTypeStats(where),
      ]);

      return {
        totalActivities,
        recentActivities,
        topUsers: userStats,
        topActions: actionStats,
        topEntityTypes: entityTypeStats,
      };
    } catch (error) {
      logger.error('Failed to get activity stats:', error);
      throw error;
    }
  }

  async searchActivities(searchTerm: string, limit: number = 50): Promise<ActivityLog[]> {
    try {
      return await ActivityLog.findAll({
        where: {
          [Op.or]: [
            { entityName: { [Op.iLike]: `%${searchTerm}%` } },
            { userName: { [Op.iLike]: `%${searchTerm}%` } },
            { userEmail: { [Op.iLike]: `%${searchTerm}%` } },
            { description: { [Op.iLike]: `%${searchTerm}%` } },
          ],
        },
        order: [['timestamp', 'DESC']],
        limit,
      });
    } catch (error) {
      logger.error(`Failed to search activities for "${searchTerm}":`, error);
      throw error;
    }
  }

  async getActivitiesByCorrelationId(correlationId: string): Promise<ActivityLog[]> {
    try {
      return await ActivityLog.findAll({
        where: {
          correlationId,
        },
        order: [['timestamp', 'ASC']],
      });
    } catch (error) {
      logger.error(`Failed to get activities for correlation ID ${correlationId}:`, error);
      throw error;
    }
  }

  async deleteOldActivities(olderThanDays: number = 90): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

      const deletedCount = await ActivityLog.destroy({
        where: {
          timestamp: {
            [Op.lt]: cutoffDate,
          },
        },
      });

      logger.info(`Deleted ${deletedCount} activity logs older than ${olderThanDays} days`);
      return deletedCount;
    } catch (error) {
      logger.error('Failed to delete old activities:', error);
      throw error;
    }
  }

  private async getUserStats(where: any): Promise<Array<{ userId: string; userName?: string; count: number }>> {
    try {
      const results = await ActivityLog.findAll({
        where,
        attributes: [
          'userId',
          'userName',
          [require('sequelize').fn('COUNT', '*'), 'count'],
        ],
        group: ['userId', 'userName'],
        order: [[require('sequelize').literal('count'), 'DESC']],
        limit: 10,
        raw: true,
      }) as any[];

      return results.map(result => ({
        userId: result.userId,
        userName: result.userName,
        count: parseInt(result.count),
      }));
    } catch (error) {
      logger.error('Failed to get user stats:', error);
      return [];
    }
  }

  private async getActionStats(where: any): Promise<Array<{ action: ActivityAction; count: number }>> {
    try {
      const results = await ActivityLog.findAll({
        where,
        attributes: [
          'action',
          [require('sequelize').fn('COUNT', '*'), 'count'],
        ],
        group: ['action'],
        order: [[require('sequelize').literal('count'), 'DESC']],
        limit: 10,
        raw: true,
      }) as any[];

      return results.map(result => ({
        action: result.action,
        count: parseInt(result.count),
      }));
    } catch (error) {
      logger.error('Failed to get action stats:', error);
      return [];
    }
  }

  private async getEntityTypeStats(where: any): Promise<Array<{ entityType: string; count: number }>> {
    try {
      const results = await ActivityLog.findAll({
        where,
        attributes: [
          'entityType',
          [require('sequelize').fn('COUNT', '*'), 'count'],
        ],
        group: ['entityType'],
        order: [[require('sequelize').literal('count'), 'DESC']],
        limit: 10,
        raw: true,
      }) as any[];

      return results.map(result => ({
        entityType: result.entityType,
        count: parseInt(result.count),
      }));
    } catch (error) {
      logger.error('Failed to get entity type stats:', error);
      return [];
    }
  }
}

export default ActivityLogService;