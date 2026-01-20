import { sequelize } from '../config/database';
import ModelVersionRepository, { ModelVersionFilters, PaginationOptions } from '../repositories/ModelVersionRepository';
import ModelRepository from '../repositories/ModelRepository';
import { eventPublisher } from '../utils/eventPublisher';
import { logger } from '../utils/logger';
import { 
  ModelVersionCreationAttributes, 
  ModelVersionUpdateAttributes,
  DeploymentStatus 
} from '../types/model';
import { ModelVersion } from '../models';

export class ModelVersionService {
  async createVersion(data: ModelVersionCreationAttributes): Promise<ModelVersion> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Creating new model version', { 
        modelId: data.modelId, 
        version: data.version 
      });

      // Verify model exists
      const modelExists = await ModelRepository.exists(data.modelId);
      if (!modelExists) {
        throw new Error(`Model with id ${data.modelId} not found`);
      }

      // Check if version already exists for this model
      const versionExists = await ModelVersionRepository.existsForModel(
        data.modelId, 
        data.version
      );
      if (versionExists) {
        throw new Error(`Version ${data.version} already exists for model ${data.modelId}`);
      }

      const version = await ModelVersionRepository.create(data, transaction);

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.version_created', {
        modelId: data.modelId,
        versionId: version.id,
        version: version.version,
        deploymentStatus: version.deploymentStatus,
      });

      logger.info('Model version created successfully', { 
        versionId: version.id, 
        modelId: data.modelId 
      });
      return version;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to create model version', { error, data });
      throw error;
    }
  }

  async getVersion(id: string, includeRelations = false): Promise<ModelVersion | null> {
    logger.debug('Retrieving model version', { versionId: id });
    return ModelVersionRepository.findById(id, includeRelations);
  }

  async getVersions(
    filters: ModelVersionFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<{ versions: ModelVersion[]; total: number; page: number; totalPages: number }> {
    logger.debug('Retrieving model versions', { filters, pagination });

    const { versions, total } = await ModelVersionRepository.findAll(filters, pagination);
    const page = pagination.page || 1;
    const limit = pagination.limit || 10;
    const totalPages = Math.ceil(total / limit);

    return { versions, total, page, totalPages };
  }

  async getVersionsByModelId(modelId: string): Promise<ModelVersion[]> {
    logger.debug('Retrieving versions by model ID', { modelId });
    return ModelVersionRepository.findByModelId(modelId);
  }

  async getVersionByModelAndVersion(modelId: string, version: string): Promise<ModelVersion | null> {
    logger.debug('Retrieving version by model and version', { modelId, version });
    return ModelVersionRepository.findByModelIdAndVersion(modelId, version);
  }

  async getLatestVersion(modelId: string): Promise<ModelVersion | null> {
    logger.debug('Retrieving latest version', { modelId });
    return ModelVersionRepository.getLatestVersion(modelId);
  }

  async updateVersion(id: string, data: ModelVersionUpdateAttributes): Promise<ModelVersion | null> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Updating model version', { versionId: id, updates: Object.keys(data) });

      const existingVersion = await ModelVersionRepository.findById(id);
      if (!existingVersion) {
        await transaction.rollback();
        return null;
      }

      const updatedVersion = await ModelVersionRepository.update(id, data, transaction);
      
      if (!updatedVersion) {
        await transaction.rollback();
        return null;
      }

      await transaction.commit();

      // Publish event for deployment status changes
      if (data.deploymentStatus && data.deploymentStatus !== existingVersion.deploymentStatus) {
        await eventPublisher.publish('model.version_deployment_status_changed', {
          modelId: updatedVersion.modelId,
          versionId: id,
          version: updatedVersion.version,
          previousStatus: existingVersion.deploymentStatus,
          newStatus: updatedVersion.deploymentStatus,
        });
      }

      logger.info('Model version updated successfully', { versionId: id });
      return updatedVersion;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to update model version', { error, versionId: id, data });
      throw error;
    }
  }

  async deleteVersion(id: string): Promise<boolean> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Deleting model version', { versionId: id });

      const version = await ModelVersionRepository.findById(id);
      if (!version) {
        await transaction.rollback();
        return false;
      }

      const deleted = await ModelVersionRepository.delete(id, transaction);
      
      if (!deleted) {
        await transaction.rollback();
        return false;
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.version_deleted', {
        modelId: version.modelId,
        versionId: id,
        version: version.version,
      });

      logger.info('Model version deleted successfully', { versionId: id });
      return true;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to delete model version', { error, versionId: id });
      throw error;
    }
  }

  async updateDeploymentStatus(
    id: string, 
    status: DeploymentStatus
  ): Promise<ModelVersion | null> {
    const transaction = await sequelize.transaction();

    try {
      logger.info('Updating version deployment status', { versionId: id, status });

      const existingVersion = await ModelVersionRepository.findById(id);
      if (!existingVersion) {
        await transaction.rollback();
        return null;
      }

      const updatedVersion = await ModelVersionRepository.updateDeploymentStatus(
        id, 
        status, 
        transaction
      );
      
      if (!updatedVersion) {
        await transaction.rollback();
        return null;
      }

      await transaction.commit();

      // Publish event
      await eventPublisher.publish('model.version_deployment_status_changed', {
        modelId: updatedVersion.modelId,
        versionId: id,
        version: updatedVersion.version,
        previousStatus: existingVersion.deploymentStatus,
        newStatus: status,
      });

      logger.info('Version deployment status updated successfully', { versionId: id, status });
      return updatedVersion;
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to update version deployment status', { 
        error, 
        versionId: id, 
        status 
      });
      throw error;
    }
  }

  async getVersionCount(modelId: string): Promise<number> {
    logger.debug('Getting version count', { modelId });
    return ModelVersionRepository.getVersionCount(modelId);
  }

  async getVersionStats(modelId?: string): Promise<{
    total: number;
    byStatus: Record<DeploymentStatus, number>;
  }> {
    logger.debug('Retrieving version statistics', { modelId });
    return ModelVersionRepository.getVersionStats(modelId);
  }

  async versionExists(id: string): Promise<boolean> {
    return ModelVersionRepository.exists(id);
  }

  async versionExistsForModel(modelId: string, version: string): Promise<boolean> {
    return ModelVersionRepository.existsForModel(modelId, version);
  }
}

export default new ModelVersionService();