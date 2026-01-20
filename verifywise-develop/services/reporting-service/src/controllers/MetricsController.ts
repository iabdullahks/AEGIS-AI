import { Request, Response } from 'express';
import { MetricsService, CreateMetricRequest } from '../services/MetricsService';
import { MetricsFilter } from '../types/reporting';
import { asyncHandler } from '../middleware/errorHandler';
import logger from '../utils/logger';

export class MetricsController {
  private metricsService: MetricsService;

  constructor() {
    this.metricsService = new MetricsService();
  }

  recordMetric = asyncHandler(async (req: Request, res: Response) => {
    const metricRequest: CreateMetricRequest = {
      name: req.body.name,
      type: req.body.type,
      value: req.body.value,
      unit: req.body.unit,
      dimensions: req.body.dimensions,
      tags: req.body.tags,
      source: req.body.source,
      aggregationPeriod: req.body.aggregationPeriod,
      metadata: req.body.metadata,
    };

    logger.info(`Recording metric: ${metricRequest.name} = ${metricRequest.value}`);

    const metric = await this.metricsService.recordMetric(metricRequest);

    res.status(201).json({
      status: 'success',
      data: metric,
    });
  });

  getMetrics = asyncHandler(async (req: Request, res: Response) => {
    const filter: MetricsFilter = {
      type: req.query.type as any,
    };

    if (req.query.startDate && req.query.endDate) {
      filter.dateRange = {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
    }

    if (req.query.aggregation) {
      filter.aggregation = req.query.aggregation as any;
    }

    if (req.query.groupBy) {
      filter.groupBy = Array.isArray(req.query.groupBy) 
        ? req.query.groupBy as string[]
        : [req.query.groupBy as string];
    }

    logger.info('Getting metrics with filter:', filter);

    const result = await this.metricsService.getMetrics(filter);

    res.status(200).json({
      status: 'success',
      data: result.metrics,
      total: result.total,
    });
  });

  getMetricAggregations = asyncHandler(async (req: Request, res: Response) => {
    const { names } = req.body;
    let dateRange;

    if (req.body.startDate && req.body.endDate) {
      dateRange = {
        startDate: req.body.startDate,
        endDate: req.body.endDate,
      };
    }

    if (!names || !Array.isArray(names)) {
      return res.status(400).json({
        status: 'error',
        message: 'Names array is required',
      });
    }

    logger.info(`Getting metric aggregations for: ${names.join(', ')}`);

    const aggregations = await this.metricsService.getMetricAggregations(names, dateRange);

    res.status(200).json({
      status: 'success',
      data: aggregations,
    });
  });

  getTrendAnalysis = asyncHandler(async (req: Request, res: Response) => {
    const { names, startDate, endDate } = req.body;
    const aggregation = req.body.aggregation || 'daily';

    if (!names || !Array.isArray(names)) {
      return res.status(400).json({
        status: 'error',
        message: 'Names array is required',
      });
    }

    if (!startDate || !endDate) {
      return res.status(400).json({
        status: 'error',
        message: 'Start date and end date are required',
      });
    }

    logger.info(`Getting trend analysis for: ${names.join(', ')}`);

    const trends = await this.metricsService.getTrendAnalysis(
      names,
      { startDate, endDate },
      aggregation
    );

    res.status(200).json({
      status: 'success',
      data: trends,
    });
  });

  getMetricsBySource = asyncHandler(async (req: Request, res: Response) => {
    const { source } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;

    logger.info(`Getting metrics for source: ${source}`);

    const metrics = await this.metricsService.getMetricsBySource(source, limit);

    res.status(200).json({
      status: 'success',
      data: metrics,
    });
  });

  getMetricsByTags = asyncHandler(async (req: Request, res: Response) => {
    const { tags } = req.query;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;

    if (!tags) {
      return res.status(400).json({
        status: 'error',
        message: 'Tags parameter is required',
      });
    }

    const tagArray = Array.isArray(tags) ? tags as string[] : [tags as string];

    logger.info(`Getting metrics for tags: ${tagArray.join(', ')}`);

    const metrics = await this.metricsService.getMetricsByTags(tagArray, limit);

    res.status(200).json({
      status: 'success',
      data: metrics,
    });
  });

  getMetricSummary = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Getting metric summary');

    const summary = await this.metricsService.getMetricSummary();

    res.status(200).json({
      status: 'success',
      data: summary,
    });
  });

  calculateCustomMetrics = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Calculating custom metrics');

    await this.metricsService.calculateCustomMetrics();

    res.status(200).json({
      status: 'success',
      message: 'Custom metrics calculation completed',
    });
  });

  deleteOldMetrics = asyncHandler(async (req: Request, res: Response) => {
    const olderThanDays = req.body.olderThanDays || 30;

    logger.info(`Deleting metrics older than ${olderThanDays} days`);

    const deletedCount = await this.metricsService.deleteOldMetrics(olderThanDays);

    res.status(200).json({
      status: 'success',
      data: {
        deletedCount,
        message: `Deleted ${deletedCount} metrics older than ${olderThanDays} days`,
      },
    });
  });
}

export default MetricsController;