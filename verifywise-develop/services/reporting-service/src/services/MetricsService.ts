import { Op } from 'sequelize';
import { Metrics } from '../models';
import { MetricType, MetricsFilter } from '../types/reporting';
import logger from '../utils/logger';

export interface CreateMetricRequest {
  name: string;
  type: MetricType;
  value: number;
  unit?: string;
  dimensions?: Record<string, string>;
  tags?: string[];
  source: string;
  aggregationPeriod?: string;
  metadata?: Record<string, any>;
}

export interface MetricAggregation {
  name: string;
  type: MetricType;
  count: number;
  sum: number;
  avg: number;
  min: number;
  max: number;
  latest: number;
  latestTimestamp: Date;
}

export interface TrendAnalysis {
  name: string;
  type: MetricType;
  trend: 'increasing' | 'decreasing' | 'stable';
  changePercent: number;
  dataPoints: Array<{
    timestamp: Date;
    value: number;
  }>;
}

export class MetricsService {
  async recordMetric(request: CreateMetricRequest): Promise<Metrics> {
    try {
      logger.debug(`Recording metric: ${request.name} = ${request.value}`);

      const metric = await Metrics.create({
        name: request.name,
        type: request.type,
        value: request.value,
        unit: request.unit,
        dimensions: request.dimensions,
        tags: request.tags,
        source: request.source,
        timestamp: new Date(),
        aggregationPeriod: request.aggregationPeriod,
        metadata: request.metadata,
      });

      return metric;
    } catch (error) {
      logger.error('Failed to record metric:', error);
      throw error;
    }
  }

  async incrementEventCount(eventType: string, category: string): Promise<void> {
    try {
      await this.recordMetric({
        name: 'events_total',
        type: MetricType.COUNTER,
        value: 1,
        source: 'reporting-service',
        dimensions: {
          event_type: eventType,
          category: category,
        },
        tags: ['events', 'activity'],
      });

      // Also record category-specific counter
      await this.recordMetric({
        name: `events_${category}_total`,
        type: MetricType.COUNTER,
        value: 1,
        source: 'reporting-service',
        dimensions: {
          event_type: eventType,
        },
        tags: ['events', category],
      });
    } catch (error) {
      logger.error(`Failed to increment event count for ${eventType}:`, error);
      throw error;
    }
  }

  async incrementCounter(counterName: string, value: number = 1): Promise<void> {
    try {
      await this.recordMetric({
        name: counterName,
        type: MetricType.COUNTER,
        value: value,
        source: 'reporting-service',
        tags: ['counter'],
      });
    } catch (error) {
      logger.error(`Failed to increment counter ${counterName}:`, error);
      throw error;
    }
  }

  async decrementCounter(counterName: string, value: number = 1): Promise<void> {
    try {
      await this.recordMetric({
        name: counterName,
        type: MetricType.COUNTER,
        value: -value,
        source: 'reporting-service',
        tags: ['counter'],
      });
    } catch (error) {
      logger.error(`Failed to decrement counter ${counterName}:`, error);
      throw error;
    }
  }

  async getMetrics(filter: MetricsFilter = {}): Promise<{ metrics: Metrics[]; total: number }> {
    try {
      const where: any = {};

      if (filter.type) {
        where.type = filter.type;
      }

      if (filter.dateRange) {
        where.timestamp = {
          [Op.between]: [
            new Date(filter.dateRange.startDate),
            new Date(filter.dateRange.endDate),
          ],
        };
      }

      const rows = await Metrics.findAll({
        where,
        order: [['timestamp', 'DESC']],
        limit: 1000, // Reasonable limit for metrics
        offset: 0,
      });

      return {
        metrics: rows,
        total: count,
      };
    } catch (error) {
      logger.error('Failed to get metrics:', error);
      throw error;
    }
  }

  async getMetricAggregations(
    names: string[],
    dateRange?: { startDate: string; endDate: string }
  ): Promise<MetricAggregation[]> {
    try {
      const where: any = {
        name: { [Op.in]: names },
      };

      if (dateRange) {
        where.timestamp = {
          [Op.between]: [
            new Date(dateRange.startDate),
            new Date(dateRange.endDate),
          ],
        };
      }

      const aggregations = await Metrics.findAll({
        where,
        attributes: [
          'name',
          'type',
          [require('sequelize').fn('COUNT', '*'), 'count'],
          [require('sequelize').fn('SUM', require('sequelize').col('value')), 'sum'],
          [require('sequelize').fn('AVG', require('sequelize').col('value')), 'avg'],
          [require('sequelize').fn('MIN', require('sequelize').col('value')), 'min'],
          [require('sequelize').fn('MAX', require('sequelize').col('value')), 'max'],
        ],
        group: ['name', 'type'],
        raw: true,
      }) as any[];

      // Get latest values for each metric
      const latestValues = await Promise.all(
        names.map(async (name) => {
          const latest = await Metrics.findOne({
            where: { name, ...where },
            order: [['timestamp', 'DESC']],
            attributes: ['value', 'timestamp'],
          });
          return { name, latest };
        })
      );

      return aggregations.map((agg) => {
        const latestValue = latestValues.find(lv => lv.name === agg.name)?.latest;
        return {
          name: agg.name,
          type: agg.type,
          count: parseInt(agg.count),
          sum: parseFloat(agg.sum) || 0,
          avg: parseFloat(agg.avg) || 0,
          min: parseFloat(agg.min) || 0,
          max: parseFloat(agg.max) || 0,
          latest: latestValue?.value || 0,
          latestTimestamp: latestValue?.timestamp || new Date(),
        };
      });
    } catch (error) {
      logger.error('Failed to get metric aggregations:', error);
      throw error;
    }
  }

  async getTrendAnalysis(
    names: string[],
    dateRange: { startDate: string; endDate: string },
    aggregation: 'hourly' | 'daily' | 'weekly' = 'daily'
  ): Promise<TrendAnalysis[]> {
    try {
      const trends: TrendAnalysis[] = [];

      for (const name of names) {
        const dataPoints = await this.getAggregatedDataPoints(name, dateRange, aggregation);
        
        if (dataPoints.length < 2) {
          trends.push({
            name,
            type: MetricType.CUSTOM, // Default type
            trend: 'stable',
            changePercent: 0,
            dataPoints,
          });
          continue;
        }

        // Calculate trend
        const firstValue = dataPoints[0].value;
        const lastValue = dataPoints[dataPoints.length - 1].value;
        const changePercent = firstValue !== 0 ? ((lastValue - firstValue) / firstValue) * 100 : 0;

        let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
        if (Math.abs(changePercent) > 5) { // 5% threshold
          trend = changePercent > 0 ? 'increasing' : 'decreasing';
        }

        // Get metric type
        const metric = await Metrics.findOne({
          where: { name },
          attributes: ['type'],
        });

        trends.push({
          name,
          type: metric?.type || MetricType.CUSTOM,
          trend,
          changePercent,
          dataPoints,
        });
      }

      return trends;
    } catch (error) {
      logger.error('Failed to get trend analysis:', error);
      throw error;
    }
  }

  async getMetricsBySource(source: string, limit: number = 100): Promise<Metrics[]> {
    try {
      return await Metrics.findAll({
        where: { source },
        order: [['timestamp', 'DESC']],
        limit,
      });
    } catch (error) {
      logger.error(`Failed to get metrics for source ${source}:`, error);
      throw error;
    }
  }

  async getMetricsByTags(tags: string[], limit: number = 100): Promise<Metrics[]> {
    try {
      return await Metrics.findAll({
        where: {
          tags: { [Op.overlap]: tags },
        },
        order: [['timestamp', 'DESC']],
        limit,
      });
    } catch (error) {
      logger.error(`Failed to get metrics for tags ${tags.join(', ')}:`, error);
      throw error;
    }
  }

  async getMetricSummary(): Promise<any> {
    try {
      const [
        totalMetrics,
        recentMetrics,
        uniqueMetricNames,
        metricSources,
        metricTypes,
      ] = await Promise.all([
        Metrics.count(),
        Metrics.count({
          where: {
            timestamp: {
              [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
            },
          },
        }),
        Metrics.count({
          distinct: true,
          col: 'name',
        }),
        Metrics.findAll({
          attributes: [
            'source',
            [require('sequelize').fn('COUNT', '*'), 'count'],
          ],
          group: ['source'],
          order: [[require('sequelize').literal('count'), 'DESC']],
          limit: 10,
          raw: true,
        }),
        Metrics.findAll({
          attributes: [
            'type',
            [require('sequelize').fn('COUNT', '*'), 'count'],
          ],
          group: ['type'],
          order: [[require('sequelize').literal('count'), 'DESC']],
          raw: true,
        }),
      ]);

      return {
        totalMetrics,
        recentMetrics,
        uniqueMetricNames,
        topSources: metricSources.map((s: any) => ({
          source: s.source,
          count: parseInt(s.count),
        })),
        metricTypeDistribution: metricTypes.map((t: any) => ({
          type: t.type,
          count: parseInt(t.count),
        })),
      };
    } catch (error) {
      logger.error('Failed to get metric summary:', error);
      throw error;
    }
  }

  async deleteOldMetrics(olderThanDays: number = 30): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

      const deletedCount = await Metrics.destroy({
        where: {
          timestamp: {
            [Op.lt]: cutoffDate,
          },
        },
      });

      logger.info(`Deleted ${deletedCount} metrics older than ${olderThanDays} days`);
      return deletedCount;
    } catch (error) {
      logger.error('Failed to delete old metrics:', error);
      throw error;
    }
  }

  async calculateCustomMetrics(): Promise<void> {
    try {
      logger.info('Calculating custom metrics');

      // Calculate derived metrics from activity logs and other data
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // Example: Calculate daily active users from activity logs
      const { ActivityLog } = require('../models');
      const dailyActiveUsers = await ActivityLog.count({
        distinct: true,
        col: 'userId',
        where: {
          timestamp: {
            [Op.gte]: today,
          },
        },
      });

      await this.recordMetric({
        name: 'daily_active_users',
        type: MetricType.USER_ACTIVITY,
        value: dailyActiveUsers,
        source: 'reporting-service',
        aggregationPeriod: 'daily',
      });

      // Example: Calculate system performance metrics
      const memoryUsage = process.memoryUsage();
      await this.recordMetric({
        name: 'memory_usage_mb',
        type: MetricType.SYSTEM_PERFORMANCE,
        value: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        unit: 'MB',
        source: 'reporting-service',
        dimensions: {
          service: 'reporting-service',
          metric_type: 'memory',
        },
      });

      logger.info('Custom metrics calculation completed');
    } catch (error) {
      logger.error('Failed to calculate custom metrics:', error);
      throw error;
    }
  }

  private async getAggregatedDataPoints(
    name: string,
    dateRange: { startDate: string; endDate: string },
    aggregation: 'hourly' | 'daily' | 'weekly'
  ): Promise<Array<{ timestamp: Date; value: number }>> {
    try {
      let dateFormat: string;
      let interval: string;

      switch (aggregation) {
        case 'hourly':
          dateFormat = 'YYYY-MM-DD HH24:00:00';
          interval = '1 hour';
          break;
        case 'weekly':
          dateFormat = 'YYYY-MM-DD';
          interval = '1 week';
          break;
        default: // daily
          dateFormat = 'YYYY-MM-DD';
          interval = '1 day';
          break;
      }

      const results = await Metrics.findAll({
        where: {
          name,
          timestamp: {
            [Op.between]: [
              new Date(dateRange.startDate),
              new Date(dateRange.endDate),
            ],
          },
        },
        attributes: [
          [require('sequelize').fn('DATE_TRUNC', aggregation, require('sequelize').col('timestamp')), 'period'],
          [require('sequelize').fn('AVG', require('sequelize').col('value')), 'avgValue'],
        ],
        group: [require('sequelize').fn('DATE_TRUNC', aggregation, require('sequelize').col('timestamp'))],
        order: [[require('sequelize').fn('DATE_TRUNC', aggregation, require('sequelize').col('timestamp')), 'ASC']],
        raw: true,
      }) as any[];

      return results.map(result => ({
        timestamp: new Date(result.period),
        value: parseFloat(result.avgValue) || 0,
      }));
    } catch (error) {
      logger.error(`Failed to get aggregated data points for ${name}:`, error);
      return [];
    }
  }
}

export default MetricsService;