import { sequelize } from '../config/database';
import ModelMetricsRepository, { ModelMetricsFilters, PaginationOptions } from '../repositories/ModelMetricsRepository';
import ModelRepository from '../repositories/ModelRepository';
import ModelVersionRepository from '../repositories/ModelVersionRepository';
import { eventPublisher } from '../utils/eventPublisher';
import { logger } from '../utils/logger';
import { 
  ModelMetricsCreationAttributes, 
  ModelMetricsUpdateAttributes 
} from '../types/model';
import { ModelMetrics } from '../models';

export class ModelMetricsService {
  async recordMetrics(data: ModelMetricsCreationAttributes): Promise<ModelMetrics> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Recording model metrics', { 
        modelId: data.modelId, 
        versionId: data.versionId,
        evaluationDate: data.evaluationDate 
      });

      // Verify model exists
      const modelExists = await ModelRepository.exists(data.modelId);
      if (!modelExists) {
        throw new Error(`Model with id ${data.modelId} not found`);
      }

      // Verify version exists if provided
      if (data.versionId) {
        const versionExists = await ModelVersionRepository.exists(data.versionId);
        if (!versionExists) {
          throw new Error(`Model version with id ${data.versionId} not found`);
        }
      }

      const metrics = await ModelMetricsRepository.create(data, transaction);

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.metrics_recorded', {
        modelId: data.modelId,
        versionId: data.versionId,
        metricsId: metrics.id,
        evaluationDate: data.evaluationDate,
        metrics: {
          accuracy: data.accuracy,
          precision: data.precision,
          recall: data.recall,
          f1Score: data.f1Score,
          auc: data.auc,
          rmse: data.rmse,
          mae: data.mae,
        },
      });

      logger.info('Model metrics recorded successfully', { 
        metricsId: metrics.id, 
        modelId: data.modelId 
      });
      return metrics;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to record model metrics', { error, data });
      throw error;
    }
  }

  async getMetrics(id: string): Promise<ModelMetrics | null> {
    logger.debug('Retrieving model metrics', { metricsId: id });
    return ModelMetricsRepository.findById(id);
  }

  async getAllMetrics(
    filters: ModelMetricsFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<{ metrics: ModelMetrics[]; total: number; page: number; totalPages: number }> {
    logger.debug('Retrieving model metrics list', { filters, pagination });

    const { metrics, total } = await ModelMetricsRepository.findAll(filters, pagination);
    const page = pagination.page || 1;
    const limit = pagination.limit || 10;
    const totalPages = Math.ceil(total / limit);

    return { metrics, total, page, totalPages };
  }

  async getModelMetrics(modelId: string): Promise<ModelMetrics[]> {
    logger.debug('Retrieving metrics for model', { modelId });

    // Verify model exists
    const modelExists = await ModelRepository.exists(modelId);
    if (!modelExists) {
      throw new Error(`Model with id ${modelId} not found`);
    }

    return ModelMetricsRepository.findByModelId(modelId);
  }

  async getVersionMetrics(versionId: string): Promise<ModelMetrics[]> {
    logger.debug('Retrieving metrics for version', { versionId });

    // Verify version exists
    const versionExists = await ModelVersionRepository.exists(versionId);
    if (!versionExists) {
      throw new Error(`Model version with id ${versionId} not found`);
    }

    return ModelMetricsRepository.findByVersionId(versionId);
  }

  async getLatestModelMetrics(modelId: string): Promise<ModelMetrics | null> {
    logger.debug('Retrieving latest metrics for model', { modelId });

    // Verify model exists
    const modelExists = await ModelRepository.exists(modelId);
    if (!modelExists) {
      throw new Error(`Model with id ${modelId} not found`);
    }

    return ModelMetricsRepository.findLatestByModelId(modelId);
  }

  async getLatestVersionMetrics(versionId: string): Promise<ModelMetrics | null> {
    logger.debug('Retrieving latest metrics for version', { versionId });

    // Verify version exists
    const versionExists = await ModelVersionRepository.exists(versionId);
    if (!versionExists) {
      throw new Error(`Model version with id ${versionId} not found`);
    }

    return ModelMetricsRepository.findLatestByVersionId(versionId);
  }

  async updateMetrics(id: string, data: ModelMetricsUpdateAttributes): Promise<ModelMetrics | null> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Updating model metrics', { metricsId: id, updates: Object.keys(data) });

      const existingMetrics = await ModelMetricsRepository.findById(id);
      if (!existingMetrics) {
        await transaction.rollback();
        return null;
      }

      const updatedMetrics = await ModelMetricsRepository.update(id, data, transaction);
      
      if (!updatedMetrics) {
        await transaction.rollback();
        return null;
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.metrics_updated', {
        modelId: updatedMetrics.modelId,
        versionId: updatedMetrics.versionId,
        metricsId: id,
        changes: data,
      });

      logger.info('Model metrics updated successfully', { metricsId: id });
      return updatedMetrics;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to update model metrics', { error, metricsId: id, data });
      throw error;
    }
  }

  async deleteMetrics(id: string): Promise<boolean> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Deleting model metrics', { metricsId: id });

      const metrics = await ModelMetricsRepository.findById(id);
      if (!metrics) {
        await transaction.rollback();
        return false;
      }

      const deleted = await ModelMetricsRepository.delete(id, transaction);
      
      if (!deleted) {
        await transaction.rollback();
        return false;
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.metrics_deleted', {
        modelId: metrics.modelId,
        versionId: metrics.versionId,
        metricsId: id,
      });

      logger.info('Model metrics deleted successfully', { metricsId: id });
      return true;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to delete model metrics', { error, metricsId: id });
      throw error;
    }
  }

  async getMetricsHistory(
    modelId: string,
    versionId?: string,
    limit = 10
  ): Promise<ModelMetrics[]> {
    logger.debug('Retrieving metrics history', { modelId, versionId, limit });

    // Verify model exists
    const modelExists = await ModelRepository.exists(modelId);
    if (!modelExists) {
      throw new Error(`Model with id ${modelId} not found`);
    }

    // Verify version exists if provided
    if (versionId) {
      const versionExists = await ModelVersionRepository.exists(versionId);
      if (!versionExists) {
        throw new Error(`Model version with id ${versionId} not found`);
      }
    }

    return ModelMetricsRepository.getMetricsHistory(modelId, versionId, limit);
  }

  async getAggregatedMetrics(
    modelId: string,
    versionId?: string
  ): Promise<{
    count: number;
    averages: {
      accuracy?: number;
      precision?: number;
      recall?: number;
      f1Score?: number;
      auc?: number;
      rmse?: number;
      mae?: number;
    };
    latest: ModelMetrics | null;
  }> {
    logger.debug('Retrieving aggregated metrics', { modelId, versionId });

    // Verify model exists
    const modelExists = await ModelRepository.exists(modelId);
    if (!modelExists) {
      throw new Error(`Model with id ${modelId} not found`);
    }

    // Verify version exists if provided
    if (versionId) {
      const versionExists = await ModelVersionRepository.exists(versionId);
      if (!versionExists) {
        throw new Error(`Model version with id ${versionId} not found`);
      }
    }

    return ModelMetricsRepository.getAggregatedMetrics(modelId, versionId);
  }

  async getMetricsTrend(
    modelId: string,
    metricName: string,
    versionId?: string,
    limit = 20
  ): Promise<Array<{ date: Date; value: number }>> {
    logger.debug('Retrieving metrics trend', { modelId, metricName, versionId, limit });

    // Verify model exists
    const modelExists = await ModelRepository.exists(modelId);
    if (!modelExists) {
      throw new Error(`Model with id ${modelId} not found`);
    }

    // Verify version exists if provided
    if (versionId) {
      const versionExists = await ModelVersionRepository.exists(versionId);
      if (!versionExists) {
        throw new Error(`Model version with id ${versionId} not found`);
      }
    }

    return ModelMetricsRepository.getMetricsTrend(modelId, metricName, versionId, limit);
  }

  async compareVersionMetrics(
    modelId: string,
    versionIds: string[]
  ): Promise<Record<string, ModelMetrics | null>> {
    logger.debug('Comparing version metrics', { modelId, versionIds });

    // Verify model exists
    const modelExists = await ModelRepository.exists(modelId);
    if (!modelExists) {
      throw new Error(`Model with id ${modelId} not found`);
    }

    // Verify all versions exist
    for (const versionId of versionIds) {
      const versionExists = await ModelVersionRepository.exists(versionId);
      if (!versionExists) {
        throw new Error(`Model version with id ${versionId} not found`);
      }
    }

    return ModelMetricsRepository.compareVersionMetrics(versionIds);
  }

  async metricsExists(id: string): Promise<boolean> {
    return ModelMetricsRepository.exists(id);
  }
}

export default new ModelMetricsService();