import { serviceAggregator, DashboardData } from '../utils/serviceAggregator';
import { DashboardConfig, Metrics } from '../models';
import {
  ExecutiveMetrics,
  OperationalMetrics,
  CustomDashboard,
  DashboardType,
  TrendData,
} from '../types/reporting';
import logger from '../utils/logger';

export class DashboardService {
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

  async getExecutiveDashboard(): Promise<ExecutiveMetrics> {
    try {
      logger.info('Getting executive dashboard data');
      
      const dashboardData = await serviceAggregator.getDashboardData();
      return dashboardData.executiveView;
    } catch (error) {
      logger.error('Failed to get executive dashboard data:', error);
      throw new Error('Failed to load executive dashboard');
    }
  }

  async getOperationalDashboard(): Promise<OperationalMetrics> {
    try {
      logger.info('Getting operational dashboard data');
      
      const dashboardData = await serviceAggregator.getDashboardData();
      return dashboardData.operationalView;
    } catch (error) {
      logger.error('Failed to get operational dashboard data:', error);
      throw new Error('Failed to load operational dashboard');
    }
  }

  async getFullDashboardData(): Promise<DashboardData> {
    try {
      logger.info('Getting full dashboard data');
      
      return await serviceAggregator.getDashboardData();
    } catch (error) {
      logger.error('Failed to get full dashboard data:', error);
      throw new Error('Failed to load dashboard data');
    }
  }

  async getProjectDetails(projectId: string): Promise<any> {
    try {
      logger.info(`Getting project details for ${projectId}`);
      
      return await serviceAggregator.getProjectDetails(projectId);
    } catch (error) {
      logger.error(`Failed to get project details for ${projectId}:`, error);
      throw new Error('Failed to load project details');
    }
  }

  async getUserActivitySummary(userId: string): Promise<any> {
    try {
      logger.info(`Getting user activity summary for ${userId}`);
      
      return await serviceAggregator.getUserActivitySummary(userId);
    } catch (error) {
      logger.error(`Failed to get user activity summary for ${userId}:`, error);
      throw new Error('Failed to load user activity summary');
    }
  }

  async getCustomDashboard(dashboardId: string): Promise<CustomDashboard> {
    try {
      logger.info(`Loading custom dashboard: ${dashboardId}`);

      const dashboardConfig = await DashboardConfig.findByPk(dashboardId);
      if (!dashboardConfig) {
        throw new Error('Dashboard configuration not found');
      }

      if (!dashboardConfig.isActive) {
        throw new Error('Dashboard is not active');
      }

      // Aggregate data for each widget
      const widgetsWithData = await Promise.all(
        dashboardConfig.widgets.map(async (widget) => {
          try {
            const data = await this.getWidgetData(widget.type, widget.config);
            return {
              ...widget,
              data,
            };
          } catch (error) {
            logger.error(`Failed to load data for widget ${widget.id}:`, error);
            return {
              ...widget,
              data: null,
              error: 'Failed to load widget data',
            };
          }
        })
      );

      return {
        id: dashboardConfig.id,
        name: dashboardConfig.name,
        widgets: widgetsWithData,
        layout: dashboardConfig.layout,
      };
    } catch (error) {
      logger.error(`Failed to load custom dashboard ${dashboardId}:`, error);
      throw error;
    }
  }

  async getDashboardConfigs(userId?: string, roleId?: string): Promise<DashboardConfig[]> {
    try {
      const where: any = { isActive: true };

      if (userId) {
        where.userId = userId;
      }

      if (roleId) {
        where.roleId = roleId;
      }

      return await DashboardConfig.findAll({
        where,
        order: [['isDefault', 'DESC'], ['name', 'ASC']],
      });
    } catch (error) {
      logger.error('Failed to get dashboard configurations:', error);
      throw error;
    }
  }

  private async getProjectsData(): Promise<any> {
    try {
      const response = await projectServiceClient.get('/api/projects/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get projects data:', error);
      return { totalCount: 0, inProgressCount: 0 };
    }
  }

  private async getRisksData(): Promise<any> {
    try {
      const response = await riskServiceClient.get('/api/risks/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get risks data:', error);
      return { activeCount: 0, recentIncidents: 0 };
    }
  }

  private async getModelsData(): Promise<any> {
    try {
      const response = await modelServiceClient.get('/api/models/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get models data:', error);
      return { totalCount: 0 };
    }
  }

  private async getPoliciesData(): Promise<any> {
    try {
      const response = await policyServiceClient.get('/api/policies/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get policies data:', error);
      return { publishedCount: 0 };
    }
  }

  private async getAssessmentsData(): Promise<any> {
    try {
      const response = await projectServiceClient.get('/api/assessments/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get assessments data:', error);
      return { completedCount: 0, averageScore: 0 };
    }
  }

  private async getTasksData(): Promise<any> {
    try {
      const response = await projectServiceClient.get('/api/tasks/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get tasks data:', error);
      return { overdueCount: 0 };
    }
  }

  private async getNotificationsData(): Promise<any> {
    try {
      const response = await notificationServiceClient.get('/api/notifications/stats');
      return response;
    } catch (error) {
      logger.warn('Failed to get notifications data:', error);
      return { sentCount: 0 };
    }
  }

  private async getTrendData(): Promise<TrendData[]> {
    try {
      // Get trend data from metrics table
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const metrics = await Metrics.findAll({
        where: {
          timestamp: {
            [require('sequelize').Op.gte]: thirtyDaysAgo,
          },
          name: ['project_count', 'risk_count', 'compliance_score'],
        },
        order: [['timestamp', 'ASC']],
      });

      // Group by date and metric name
      const trendMap = new Map<string, Map<string, number>>();

      metrics.forEach((metric) => {
        const date = metric.timestamp.toISOString().split('T')[0];
        if (!trendMap.has(date)) {
          trendMap.set(date, new Map());
        }
        trendMap.get(date)!.set(metric.name, metric.value);
      });

      // Convert to trend data format
      const trends: TrendData[] = [];
      trendMap.forEach((values, date) => {
        values.forEach((value, label) => {
          trends.push({ date, value, label });
        });
      });

      return trends;
    } catch (error) {
      logger.warn('Failed to get trend data:', error);
      return [];
    }
  }

  private async getWidgetData(widgetType: string, config: Record<string, any>): Promise<any> {
    switch (widgetType) {
      case 'project_count':
        return this.getProjectsData();
      case 'risk_count':
        return this.getRisksData();
      case 'model_count':
        return this.getModelsData();
      case 'compliance_score':
        return this.getAssessmentsData();
      case 'recent_activities':
        return this.getRecentActivities(config.limit || 10);
      case 'trend_chart':
        return this.getTrendData();
      default:
        logger.warn(`Unknown widget type: ${widgetType}`);
        return null;
    }
  }

  private async getRecentActivities(limit: number = 10): Promise<any> {
    try {
      // This would typically come from the activity logs
      // For now, return empty array as activity logging is implemented separately
      return [];
    } catch (error) {
      logger.warn('Failed to get recent activities:', error);
      return [];
    }
  }

  private extractValue(promiseResult: PromiseSettledResult<any>, key: string, defaultValue: any): any {
    if (promiseResult.status === 'fulfilled' && promiseResult.value && promiseResult.value[key] !== undefined) {
      return promiseResult.value[key];
    }
    return defaultValue;
  }

  /**
   * Invalidate cached dashboard data
   */
  async invalidateCache(cacheKey: string): Promise<void> {
    try {
      if (this.cache.has(cacheKey)) {
        this.cache.delete(cacheKey);
        logger.debug(`Invalidated cache for key: ${cacheKey}`);
      }
    } catch (error) {
      logger.error(`Failed to invalidate cache for key ${cacheKey}:`, error);
    }
  }

  /**
   * Clear all cached dashboard data
   */
  async clearAllCache(): Promise<void> {
    try {
      this.cache.clear();
      logger.info('Cleared all dashboard cache');
    } catch (error) {
      logger.error('Failed to clear dashboard cache:', error);
    }
  }

  /**
   * Get cached data or execute function and cache result
   */
  private async getCachedData<T>(
    cacheKey: string,
    fetchFunction: () => Promise<T>,
    ttl: number = this.DEFAULT_TTL
  ): Promise<T> {
    const cached = this.cache.get(cacheKey);
    const now = Date.now();

    if (cached && now - cached.timestamp < cached.ttl) {
      logger.debug(`Cache hit for key: ${cacheKey}`);
      return cached.data;
    }

    logger.debug(`Cache miss for key: ${cacheKey}, fetching fresh data`);
    const data = await fetchFunction();
    
    this.cache.set(cacheKey, {
      data,
      timestamp: now,
      ttl,
    });

    return data;
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    const now = Date.now();
    let validEntries = 0;
    let expiredEntries = 0;

    this.cache.forEach((entry) => {
      if (now - entry.timestamp < entry.ttl) {
        validEntries++;
      } else {
        expiredEntries++;
      }
    });

    return {
      totalEntries: this.cache.size,
      validEntries,
      expiredEntries,
    };
  }
}

export default DashboardService;