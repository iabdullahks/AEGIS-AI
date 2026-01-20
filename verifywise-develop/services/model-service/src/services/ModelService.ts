import { sequelize } from '../config/database';
import ModelRepository, { ModelFilters, PaginationOptions } from '../repositories/ModelRepository';
import ModelVersionRepository from '../repositories/ModelVersionRepository';
import { eventPublisher } from '../utils/eventPublisher';
import { logger } from '../utils/logger';
import { 
  ModelCreationAttributes, 
  ModelUpdateAttributes,
  ModelVersionCreationAttributes,
  ModelStatus,
  ModelType,
  DeploymentStatus 
} from '../types/model';
import { Model } from '../models';

export class ModelService {
  async createModel(data: ModelCreationAttributes): Promise<Model> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Creating new model', { name: data.name, ownerId: data.ownerId });

      // Create the model
      const model = await ModelRepository.create(data, transaction);

      // Create initial version if version data is provided
      if (data.version) {
        const versionData: ModelVersionCreationAttributes = {
          modelId: model.id,
          version: data.version,
          deploymentStatus: DeploymentStatus.PENDING,
          metadata: {
            initialVersion: true,
          },
        };

        await ModelVersionRepository.create(versionData, transaction);
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.registered', {
        modelId: model.id,
        name: model.name,
        type: model.type,
        ownerId: model.ownerId,
        projectId: model.projectId,
      });

      logger.info('Model created successfully', { modelId: model.id });
      return model;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to create model', { error, data });
      throw error;
    }
  }

  async getModel(id: string, includeRelations = false): Promise<Model | null> {
    logger.debug('Retrieving model', { modelId: id });
    return ModelRepository.findById(id, includeRelations);
  }

  async getModels(
    filters: ModelFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<{ models: Model[]; total: number; page: number; totalPages: number }> {
    logger.debug('Retrieving models', { filters, pagination });

    const { models, total } = await ModelRepository.findAll(filters, pagination);
    const page = pagination.page || 1;
    const limit = pagination.limit || 10;
    const totalPages = Math.ceil(total / limit);

    return { models, total, page, totalPages };
  }

  async updateModel(id: string, data: ModelUpdateAttributes): Promise<Model | null> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Updating model', { modelId: id, updates: Object.keys(data) });

      const existingModel = await ModelRepository.findById(id);
      if (!existingModel) {
        await transaction.rollback();
        return null;
      }

      const updatedModel = await ModelRepository.update(id, data, transaction);
      
      if (!updatedModel) {
        await transaction.rollback();
        return null;
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.updated', {
        modelId: id,
        changes: data,
        previousStatus: existingModel.status,
        newStatus: updatedModel.status,
      });

      logger.info('Model updated successfully', { modelId: id });
      return updatedModel;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to update model', { error, modelId: id, data });
      throw error;
    }
  }

  async deleteModel(id: string): Promise<boolean> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Deleting model', { modelId: id });

      const model = await ModelRepository.findById(id);
      if (!model) {
        await transaction.rollback();
        return false;
      }

      const deleted = await ModelRepository.delete(id, transaction);
      
      if (!deleted) {
        await transaction.rollback();
        return false;
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.deleted', {
        modelId: id,
        name: model.name,
        ownerId: model.ownerId,
        projectId: model.projectId,
      });

      logger.info('Model deleted successfully', { modelId: id });
      return true;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to delete model', { error, modelId: id });
      throw error;
    }
  }

  async updateModelStatus(id: string, status: ModelStatus): Promise<Model | null> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Updating model status', { modelId: id, status });

      const existingModel = await ModelRepository.findById(id);
      if (!existingModel) {
        await transaction.rollback();
        return null;
      }

      const updatedModel = await ModelRepository.updateStatus(id, status, transaction);
      
      if (!updatedModel) {
        await transaction.rollback();
        return null;
      }

      await transaction.commit();

      // Publish event for status changes
      if (status === ModelStatus.DEPLOYED) {
        await eventPublisher.publish('model.deployed', {
          modelId: id,
          name: updatedModel.name,
          previousStatus: existingModel.status,
          newStatus: status,
        });
      } else if (status === ModelStatus.RETIRED) {
        await eventPublisher.publish('model.retired', {
          modelId: id,
          name: updatedModel.name,
          previousStatus: existingModel.status,
          newStatus: status,
        });
      }

      logger.info('Model status updated successfully', { modelId: id, status });
      return updatedModel;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to update model status', { error, modelId: id, status });
      throw error;
    }
  }

  async getModelsByOwner(ownerId: string): Promise<Model[]> {
    logger.debug('Retrieving models by owner', { ownerId });
    return ModelRepository.findByOwner(ownerId);
  }

  async getModelsByProject(projectId: string): Promise<Model[]> {
    logger.debug('Retrieving models by project', { projectId });
    return ModelRepository.findByProject(projectId);
  }

  async getModelsByStatus(status: ModelStatus): Promise<Model[]> {
    logger.debug('Retrieving models by status', { status });
    return ModelRepository.findByStatus(status);
  }

  async getModelStats(ownerId?: string): Promise<{
    total: number;
    byStatus: Record<ModelStatus, number>;
    byType: Record<ModelType, number>;
  }> {
    logger.debug('Retrieving model statistics', { ownerId });
    return ModelRepository.getModelStats(ownerId);
  }

  async modelExists(id: string): Promise<boolean> {
    return ModelRepository.exists(id);
  }

  async validateModelOwnership(modelId: string, ownerId: string): Promise<boolean> {
    const model = await ModelRepository.findById(modelId);
    return model?.ownerId === ownerId;
  }

  async searchModels(query: string, filters: Omit<ModelFilters, 'search'> = {}): Promise<Model[]> {
    logger.debug('Searching models', { query, filters });
    
    const searchFilters: ModelFilters = {
      ...filters,
      search: query,
    };

    const { models } = await ModelRepository.findAll(searchFilters, { limit: 50 });
    return models;
  }
}

export default new ModelService();