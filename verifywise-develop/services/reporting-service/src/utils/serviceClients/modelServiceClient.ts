import { modelServiceClient } from '../serviceClient';
import logger from '../logger';

export interface Model {
  id: string;
  name: string;
  description: string;
  type: string;
  framework: string;
  version: string;
  status: string;
  ownerId: string;
  projectId?: string;
  trainingData: string;
  parameters: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface ModelVersion {
  id: string;
  modelId: string;
  version: string;
  changes: string;
  performanceMetrics: Record<string, number>;
  deploymentStatus: string;
  createdAt: string;
}

export interface ModelMetrics {
  id: string;
  modelId: string;
  accuracy?: number;
  precision?: number;
  recall?: number;
  f1Score?: number;
  customMetrics: Record<string, number>;
  measuredAt: string;
}

export interface ModelSummaryMetrics {
  totalModels: number;
  activeModels: number;
  deployedModels: number;
  modelsByType: Record<string, number>;
  modelsByFramework: Record<string, number>;
  modelsByStatus: Record<string, number>;
}

export class ModelServiceClient {
  async getModel(modelId: string): Promise<Model | null> {
    try {
      return await modelServiceClient.get<Model>(`/api/models/${modelId}`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get model ${modelId}:`, error);
      throw new Error(`Failed to retrieve model: ${error.message}`);
    }
  }

  async getModels(page: number = 1, limit: number = 50, filters?: {
    type?: string;
    status?: string;
    framework?: string;
    ownerId?: string;
    projectId?: string;
  }): Promise<{
    data: Model[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await modelServiceClient.get<any>('/api/models', {
        params: { page, limit, ...filters },
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get models:', error);
      throw new Error(`Failed to retrieve models: ${error.message}`);
    }
  }

  async getModelsByIds(modelIds: string[]): Promise<Model[]> {
    try {
      if (modelIds.length === 0) return [];
      
      return await modelServiceClient.post<Model[]>('/api/models/batch', {
        modelIds
      });
    } catch (error: any) {
      logger.error('Failed to get models by IDs:', error);
      throw new Error(`Failed to retrieve models: ${error.message}`);
    }
  }

  async getProjectModels(projectId: string): Promise<Model[]> {
    try {
      return await modelServiceClient.get<Model[]>('/api/models', {
        params: { projectId },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get models for project ${projectId}:`, error);
      throw new Error(`Failed to retrieve project models: ${error.message}`);
    }
  }

  async getModelVersions(modelId: string): Promise<ModelVersion[]> {
    try {
      return await modelServiceClient.get<ModelVersion[]>(`/api/models/${modelId}/versions`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get versions for model ${modelId}:`, error);
      throw new Error(`Failed to retrieve model versions: ${error.message}`);
    }
  }

  async getModelMetrics(modelId: string): Promise<ModelMetrics[]> {
    try {
      return await modelServiceClient.get<ModelMetrics[]>(`/api/models/${modelId}/metrics`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get metrics for model ${modelId}:`, error);
      throw new Error(`Failed to retrieve model metrics: ${error.message}`);
    }
  }

  async getLatestModelMetrics(modelId: string): Promise<ModelMetrics | null> {
    try {
      const metrics = await this.getModelMetrics(modelId);
      return metrics.length > 0 ? metrics[0] : null;
    } catch (error: any) {
      logger.error(`Failed to get latest metrics for model ${modelId}:`, error);
      return null;
    }
  }

  async getModelSummaryMetrics(): Promise<ModelSummaryMetrics> {
    try {
      return await modelServiceClient.get<ModelSummaryMetrics>('/api/models/metrics/summary', {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get model summary metrics:', error);
      throw new Error(`Failed to retrieve model summary metrics: ${error.message}`);
    }
  }

  async getUserModels(userId: string): Promise<Model[]> {
    try {
      return await modelServiceClient.get<Model[]>('/api/models', {
        params: { ownerId: userId },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get models for user ${userId}:`, error);
      throw new Error(`Failed to retrieve user models: ${error.message}`);
    }
  }

  async getDeployedModels(): Promise<Model[]> {
    try {
      return await modelServiceClient.get<Model[]>('/api/models/deployed', {
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get deployed models:', error);
      throw new Error(`Failed to retrieve deployed models: ${error.message}`);
    }
  }

  // Graceful fallback methods
  async getModelSafely(modelId: string): Promise<Model | null> {
    try {
      return await this.getModel(modelId);
    } catch (error) {
      logger.warn(`Failed to get model ${modelId}, returning null:`, error);
      return null;
    }
  }

  async getModelsSafely(modelIds: string[]): Promise<Model[]> {
    try {
      return await this.getModelsByIds(modelIds);
    } catch (error) {
      logger.warn('Failed to get models, returning empty array:', error);
      return [];
    }
  }

  async getProjectModelsSafely(projectId: string): Promise<Model[]> {
    try {
      return await this.getProjectModels(projectId);
    } catch (error) {
      logger.warn(`Failed to get project models for ${projectId}, returning empty array:`, error);
      return [];
    }
  }

  async getModelSummaryMetricsSafely(): Promise<ModelSummaryMetrics> {
    try {
      return await this.getModelSummaryMetrics();
    } catch (error) {
      logger.warn('Failed to get model summary metrics, returning defaults:', error);
      return {
        totalModels: 0,
        activeModels: 0,
        deployedModels: 0,
        modelsByType: {},
        modelsByFramework: {},
        modelsByStatus: {}
      };
    }
  }
}

export const modelService = new ModelServiceClient();