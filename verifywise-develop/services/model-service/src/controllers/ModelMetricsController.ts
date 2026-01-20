import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import ModelMetricsService from '../services/ModelMetricsService';
import { logger } from '../utils/logger';

export class ModelMetricsController {
  async recordMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }

      const { id: modelId } = req.params;
      const metricsData = {
        ...req.body,
        modelId,
        evaluationDate: req.body.evaluationDate ? new Date(req.body.evaluationDate) : new Date(),
      };

      const metrics = await ModelMetricsService.recordMetrics(metricsData);

      res.status(201).json({
        success: true,
        data: metrics,
        message: 'Model metrics recorded successfully',
      });
    } catch (error) {
      logger.error('Error recording model metrics', { 
        error, 
        modelId: req.params.id, 
        body: req.body 
      });
      next(error);
    }
  }

  async getModelMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: modelId } = req.params;
      const {
        page = 1,
        limit = 10,
        sortBy = 'evaluationDate',
        sortOrder = 'DESC',
        versionId,
        evaluationContext,
        dateFrom,
        dateTo,
      } = req.query;

      const filters = {
        modelId,
        ...(versionId && { versionId: versionId as string }),
        ...(evaluationContext && { evaluationContext: evaluationContext as string }),
        ...(dateFrom && { dateFrom: new Date(dateFrom as string) }),
        ...(dateTo && { dateTo: new Date(dateTo as string) }),
      };

      const pagination = {
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'ASC' | 'DESC',
      };

      const result = await ModelMetricsService.getAllMetrics(filters, pagination);

      res.json({
        success: true,
        data: result.metrics,
        pagination: {
          page: result.page,
          limit: pagination.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      logger.error('Error retrieving model metrics', { 
        error, 
        modelId: req.params.id, 
        query: req.query 
      });
      next(error);
    }
  }

  async getLatestModelMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: modelId } = req.params;

      const metrics = await ModelMetricsService.getLatestModelMetrics(modelId);

      if (!metrics) {
        res.status(404).json({
          error: 'No metrics found',
          message: `No metrics found for model ${modelId}`,
        });
        return;
      }

      res.json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      logger.error('Error retrieving latest model metrics', { 
        error, 
        modelId: req.params.id 
      });
      next(error);
    }
  }

  async getMetricsHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: modelId } = req.params;
      const { versionId, limit = 10 } = req.query;

      const history = await ModelMetricsService.getMetricsHistory(
        modelId,
        versionId as string,
        parseInt(limit as string, 10)
      );

      res.json({
        success: true,
        data: history,
      });
    } catch (error) {
      logger.error('Error retrieving metrics history', { 
        error, 
        modelId: req.params.id, 
        query: req.query 
      });
      next(error);
    }
  }

  async getAggregatedMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: modelId } = req.params;
      const { versionId } = req.query;

      const aggregated = await ModelMetricsService.getAggregatedMetrics(
        modelId,
        versionId as string
      );

      res.json({
        success: true,
        data: aggregated,
      });
    } catch (error) {
      logger.error('Error retrieving aggregated metrics', { 
        error, 
        modelId: req.params.id, 
        query: req.query 
      });
      next(error);
    }
  }

  async getMetricsTrend(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: modelId } = req.params;
      const { metric, versionId, limit = 20 } = req.query;

      if (!metric) {
        res.status(400).json({
          error: 'Metric parameter is required',
          message: 'Please specify which metric to get trend for',
        });
        return;
      }

      const trend = await ModelMetricsService.getMetricsTrend(
        modelId,
        metric as string,
        versionId as string,
        parseInt(limit as string, 10)
      );

      res.json({
        success: true,
        data: trend,
        metric: metric as string,
      });
    } catch (error) {
      logger.error('Error retrieving metrics trend', { 
        error, 
        modelId: req.params.id, 
        query: req.query 
      });
      next(error);
    }
  }

  async compareVersionMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: modelId } = req.params;
      const { versionIds } = req.query;

      if (!versionIds) {
        res.status(400).json({
          error: 'Version IDs parameter is required',
          message: 'Please provide comma-separated version IDs to compare',
        });
        return;
      }

      const versionIdArray = (versionIds as string).split(',').map(id => id.trim());

      const comparison = await ModelMetricsService.compareVersionMetrics(
        modelId,
        versionIdArray
      );

      res.json({
        success: true,
        data: comparison,
      });
    } catch (error) {
      logger.error('Error comparing version metrics', { 
        error, 
        modelId: req.params.id, 
        query: req.query 
      });
      next(error);
    }
  }

  async getMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { metricsId } = req.params;

      const metrics = await ModelMetricsService.getMetrics(metricsId);

      if (!metrics) {
        res.status(404).json({
          error: 'Metrics not found',
          message: `Metrics with id ${metricsId} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      logger.error('Error retrieving metrics', { 
        error, 
        metricsId: req.params.metricsId 
      });
      next(error);
    }
  }

  async updateMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }

      const { metricsId } = req.params;
      const metrics = await ModelMetricsService.updateMetrics(metricsId, req.body);

      if (!metrics) {
        res.status(404).json({
          error: 'Metrics not found',
          message: `Metrics with id ${metricsId} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        data: metrics,
        message: 'Metrics updated successfully',
      });
    } catch (error) {
      logger.error('Error updating metrics', { 
        error, 
        metricsId: req.params.metricsId, 
        body: req.body 
      });
      next(error);
    }
  }

  async deleteMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { metricsId } = req.params;
      const deleted = await ModelMetricsService.deleteMetrics(metricsId);

      if (!deleted) {
        res.status(404).json({
          error: 'Metrics not found',
          message: `Metrics with id ${metricsId} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        message: 'Metrics deleted successfully',
      });
    } catch (error) {
      logger.error('Error deleting metrics', { 
        error, 
        metricsId: req.params.metricsId 
      });
      next(error);
    }
  }
}

export default new ModelMetricsController();