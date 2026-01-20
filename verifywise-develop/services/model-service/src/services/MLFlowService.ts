import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import ModelService from './ModelService';
import ModelVersionService from './ModelVersionService';
import ModelMetricsService from './ModelMetricsService';
import { 
  ModelCreationAttributes, 
  ModelVersionCreationAttributes, 
  ModelMetricsCreationAttributes,
  ModelType,
  ModelStatus,
  DeploymentStatus 
} from '../types/model';

interface MLFlowExperiment {
  experiment_id: string;
  name: string;
  artifact_location: string;
  lifecycle_stage: string;
  creation_time: number;
  last_update_time: number;
}

interface MLFlowRun {
  info: {
    run_id: string;
    run_uuid: string;
    experiment_id: string;
    user_id: string;
    status: string;
    start_time: number;
    end_time?: number;
    artifact_uri: string;
    lifecycle_stage: string;
  };
  data: {
    metrics: Record<string, number>;
    params: Record<string, string>;
    tags: Record<string, string>;
  };
}

interface MLFlowModel {
  name: string;
  creation_timestamp: number;
  last_updated_timestamp: number;
  description?: string;
  latest_versions: MLFlowModelVersion[];
}

interface MLFlowModelVersion {
  name: string;
  version: string;
  creation_timestamp: number;
  last_updated_timestamp: number;
  description?: string;
  user_id: string;
  current_stage: string;
  source: string;
  run_id?: string;
  status: string;
  status_message?: string;
}

export class MLFlowService {
  private client?: AxiosInstance;
  private enabled: boolean;

  constructor() {
    this.enabled = config.mlflow.enabled;
    
    if (this.enabled) {
      this.client = axios.create({
        baseURL: config.mlflow.trackingUri,
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
        },
      });

      // Add request/response interceptors for logging
      this.client.interceptors.request.use(
        (config) => {
          logger.debug('MLFlow API request', { 
            method: config.method, 
            url: config.url,
            data: config.data 
          });
          return config;
        },
        (error) => {
          logger.error('MLFlow API request error', { error });
          return Promise.reject(error);
        }
      );

      this.client.interceptors.response.use(
        (response) => {
          logger.debug('MLFlow API response', { 
            status: response.status, 
            url: response.config.url 
          });
          return response;
        },
        (error) => {
          logger.error('MLFlow API response error', { 
            error: error.message,
            status: error.response?.status,
            url: error.config?.url 
          });
          return Promise.reject(error);
        }
      );
    } else {
      logger.info('MLFlow integration is disabled');
    }
  }

  async isEnabled(): Promise<boolean> {
    return this.enabled;
  }

  async testConnection(): Promise<boolean> {
    if (!this.enabled || !this.client) {
      return false;
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/experiments/list');
      return response.status === 200;
    } catch (error) {
      logger.error('MLFlow connection test failed', { error });
      return false;
    }
  }

  async syncExperiments(): Promise<void> {
    if (!this.enabled || !this.client) {
      logger.warn('MLFlow is disabled, skipping experiment sync');
      return;
    }

    try {
      logger.info('Starting MLFlow experiments sync');

      const response = await this.client.get('/api/2.0/mlflow/experiments/list');
      const experiments: MLFlowExperiment[] = response.data.experiments || [];

      logger.info(`Found ${experiments.length} experiments in MLFlow`);

      for (const experiment of experiments) {
        await this.syncExperimentRuns(experiment);
      }

      logger.info('MLFlow experiments sync completed');
    } catch (error) {
      logger.error('Failed to sync MLFlow experiments', { error });
      throw error;
    }
  }

  private async syncExperimentRuns(experiment: MLFlowExperiment): Promise<void> {
    try {
      logger.debug('Syncing runs for experiment', { experimentId: experiment.experiment_id });

      const response = await this.client!.post('/api/2.0/mlflow/runs/search', {
        experiment_ids: [experiment.experiment_id],
        max_results: 100,
      });

      const runs: MLFlowRun[] = response.data.runs || [];

      for (const run of runs) {
        await this.syncRunAsModel(run, experiment);
      }
    } catch (error) {
      logger.error('Failed to sync experiment runs', { 
        error, 
        experimentId: experiment.experiment_id 
      });
    }
  }

  private async syncRunAsModel(run: MLFlowRun, experiment: MLFlowExperiment): Promise<void> {
    try {
      // Extract model information from run
      const modelName = run.data.tags['mlflow.runName'] || `Run-${run.info.run_id}`;
      const modelType = this.inferModelType(run.data.tags, run.data.params);
      const framework = run.data.tags['mlflow.source.type'] || 'unknown';
      
      // Check if model already exists (by MLFlow run ID in metadata)
      const existingModels = await ModelService.searchModels(modelName);
      const existingModel = existingModels.find(model => 
        model.metadata?.mlflowRunId === run.info.run_id
      );

      if (existingModel) {
        logger.debug('Model already synced from MLFlow', { 
          modelId: existingModel.id, 
          runId: run.info.run_id 
        });
        return;
      }

      // Create model from MLFlow run
      const modelData: ModelCreationAttributes = {
        name: modelName,
        description: `Synced from MLFlow experiment: ${experiment.name}`,
        type: modelType,
        framework,
        version: '1.0.0',
        status: this.mapRunStatusToModelStatus(run.info.status),
        ownerId: run.info.user_id || 'mlflow-sync',
        parameters: run.data.params,
        metadata: {
          mlflowRunId: run.info.run_id,
          mlflowExperimentId: experiment.experiment_id,
          mlflowArtifactUri: run.info.artifact_uri,
          syncedAt: new Date().toISOString(),
        },
      };

      const model = await ModelService.createModel(modelData);

      // Create version
      const versionData: ModelVersionCreationAttributes = {
        modelId: model.id,
        version: '1.0.0',
        changes: 'Initial version synced from MLFlow',
        performanceMetrics: run.data.metrics,
        deploymentStatus: DeploymentStatus.PENDING,
        artifactPath: run.info.artifact_uri,
        metadata: {
          mlflowRunId: run.info.run_id,
          syncedAt: new Date().toISOString(),
        },
      };

      const version = await ModelVersionService.createVersion(versionData);

      // Record metrics if available
      if (Object.keys(run.data.metrics).length > 0) {
        const metricsData: ModelMetricsCreationAttributes = {
          modelId: model.id,
          versionId: version.id,
          evaluationDate: new Date(run.info.start_time),
          customMetrics: run.data.metrics,
          evaluationContext: 'MLFlow sync',
          ...this.extractStandardMetrics(run.data.metrics),
        };

        await ModelMetricsService.recordMetrics(metricsData);
      }

      logger.info('Successfully synced MLFlow run as model', {
        modelId: model.id,
        runId: run.info.run_id,
        experimentId: experiment.experiment_id,
      });
    } catch (error) {
      logger.error('Failed to sync MLFlow run as model', { 
        error, 
        runId: run.info.run_id 
      });
    }
  }

  async syncRegisteredModels(): Promise<void> {
    if (!this.enabled || !this.client) {
      logger.warn('MLFlow is disabled, skipping registered models sync');
      return;
    }

    try {
      logger.info('Starting MLFlow registered models sync');

      const response = await this.client.get('/api/2.0/mlflow/registered-models/list');
      const models: MLFlowModel[] = response.data.registered_models || [];

      logger.info(`Found ${models.length} registered models in MLFlow`);

      for (const mlflowModel of models) {
        await this.syncRegisteredModel(mlflowModel);
      }

      logger.info('MLFlow registered models sync completed');
    } catch (error) {
      logger.error('Failed to sync MLFlow registered models', { error });
      throw error;
    }
  }

  private async syncRegisteredModel(mlflowModel: MLFlowModel): Promise<void> {
    try {
      logger.debug('Syncing registered model', { modelName: mlflowModel.name });

      // Check if model already exists
      const existingModels = await ModelService.searchModels(mlflowModel.name);
      const existingModel = existingModels.find(model => 
        model.metadata?.mlflowModelName === mlflowModel.name
      );

      let model;
      if (existingModel) {
        model = existingModel;
        logger.debug('Using existing model for MLFlow sync', { modelId: model.id });
      } else {
        // Create new model
        const modelData: ModelCreationAttributes = {
          name: mlflowModel.name,
          description: mlflowModel.description || `Registered model synced from MLFlow`,
          type: ModelType.OTHER, // Default type, can be inferred later
          framework: 'mlflow',
          version: mlflowModel.latest_versions[0]?.version || '1.0.0',
          status: ModelStatus.TRAINED,
          ownerId: 'mlflow-sync',
          parameters: {},
          metadata: {
            mlflowModelName: mlflowModel.name,
            syncedAt: new Date().toISOString(),
          },
        };

        model = await ModelService.createModel(modelData);
        logger.info('Created new model from MLFlow registered model', { 
          modelId: model.id, 
          mlflowModelName: mlflowModel.name 
        });
      }

      // Sync versions
      for (const mlflowVersion of mlflowModel.latest_versions) {
        await this.syncModelVersion(model.id, mlflowVersion);
      }
    } catch (error) {
      logger.error('Failed to sync MLFlow registered model', { 
        error, 
        modelName: mlflowModel.name 
      });
    }
  }

  private async syncModelVersion(
    modelId: string, 
    mlflowVersion: MLFlowModelVersion
  ): Promise<void> {
    try {
      // Check if version already exists
      const existingVersion = await ModelVersionService.getVersionByModelAndVersion(
        modelId, 
        mlflowVersion.version
      );

      if (existingVersion && existingVersion.metadata?.mlflowVersionSynced) {
        logger.debug('Model version already synced from MLFlow', { 
          versionId: existingVersion.id, 
          version: mlflowVersion.version 
        });
        return;
      }

      const versionData: ModelVersionCreationAttributes = {
        modelId,
        version: mlflowVersion.version,
        changes: mlflowVersion.description || 'Synced from MLFlow',
        deploymentStatus: this.mapMLFlowStageToDeploymentStatus(mlflowVersion.current_stage),
        artifactPath: mlflowVersion.source,
        metadata: {
          mlflowVersionSynced: true,
          mlflowStage: mlflowVersion.current_stage,
          mlflowRunId: mlflowVersion.run_id,
          syncedAt: new Date().toISOString(),
        },
      };

      const version = await ModelVersionService.createVersion(versionData);

      logger.info('Successfully synced MLFlow model version', {
        versionId: version.id,
        modelId,
        version: mlflowVersion.version,
      });
    } catch (error) {
      logger.error('Failed to sync MLFlow model version', { 
        error, 
        modelId, 
        version: mlflowVersion.version 
      });
    }
  }

  private inferModelType(tags: Record<string, string>, params: Record<string, string>): ModelType {
    // Try to infer model type from tags and parameters
    const sourceType = tags['mlflow.source.type']?.toLowerCase() || '';
    const sourceName = tags['mlflow.source.name']?.toLowerCase() || '';
    
    // Check parameters for hints
    const paramKeys = Object.keys(params).join(' ').toLowerCase();
    
    if (sourceType.includes('sklearn') || sourceName.includes('sklearn')) {
      if (paramKeys.includes('classifier') || paramKeys.includes('classification')) {
        return ModelType.CLASSIFICATION;
      }
      if (paramKeys.includes('regressor') || paramKeys.includes('regression')) {
        return ModelType.REGRESSION;
      }
      if (paramKeys.includes('cluster')) {
        return ModelType.CLUSTERING;
      }
    }
    
    if (sourceType.includes('tensorflow') || sourceType.includes('keras') || 
        sourceName.includes('tensorflow') || sourceName.includes('keras')) {
      return ModelType.NLP; // Default for TensorFlow models
    }
    
    if (sourceType.includes('pytorch') || sourceName.includes('pytorch')) {
      return ModelType.NLP; // Default for PyTorch models
    }
    
    return ModelType.OTHER;
  }

  private mapRunStatusToModelStatus(mlflowStatus: string): ModelStatus {
    switch (mlflowStatus.toUpperCase()) {
      case 'FINISHED':
        return ModelStatus.TRAINED;
      case 'RUNNING':
        return ModelStatus.TRAINING;
      case 'FAILED':
        return ModelStatus.FAILED;
      case 'KILLED':
        return ModelStatus.FAILED;
      default:
        return ModelStatus.DRAFT;
    }
  }

  private mapMLFlowStageToDeploymentStatus(stage: string): DeploymentStatus {
    switch (stage.toLowerCase()) {
      case 'production':
        return DeploymentStatus.DEPLOYED;
      case 'staging':
        return DeploymentStatus.DEPLOYING;
      case 'archived':
        return DeploymentStatus.STOPPED;
      default:
        return DeploymentStatus.PENDING;
    }
  }

  private extractStandardMetrics(metrics: Record<string, number>): Partial<ModelMetricsCreationAttributes> {
    const standardMetrics: Partial<ModelMetricsCreationAttributes> = {};
    
    // Map common metric names
    const metricMappings = {
      accuracy: ['accuracy', 'acc'],
      precision: ['precision', 'prec'],
      recall: ['recall', 'rec'],
      f1Score: ['f1', 'f1_score', 'f1score'],
      auc: ['auc', 'roc_auc', 'auc_score'],
      rmse: ['rmse', 'root_mean_squared_error'],
      mae: ['mae', 'mean_absolute_error'],
    };
    
    for (const [standardName, possibleNames] of Object.entries(metricMappings)) {
      for (const possibleName of possibleNames) {
        if (metrics[possibleName] !== undefined) {
          (standardMetrics as any)[standardName] = metrics[possibleName];
          break;
        }
      }
    }
    
    return standardMetrics;
  }

  async getMLFlowModelInfo(modelName: string): Promise<MLFlowModel | null> {
    if (!this.enabled || !this.client) {
      return null;
    }

    try {
      const response = await this.client.get(`/api/2.0/mlflow/registered-models/get`, {
        params: { name: modelName },
      });
      return response.data.registered_model;
    } catch (error) {
      logger.error('Failed to get MLFlow model info', { error, modelName });
      return null;
    }
  }

  async getMLFlowRunInfo(runId: string): Promise<MLFlowRun | null> {
    if (!this.enabled || !this.client) {
      return null;
    }

    try {
      const response = await this.client.get(`/api/2.0/mlflow/runs/get`, {
        params: { run_id: runId },
      });
      return response.data.run;
    } catch (error) {
      logger.error('Failed to get MLFlow run info', { error, runId });
      return null;
    }
  }

  /**
   * List all experiments from MLFlow
   */
  async listExperiments(): Promise<MLFlowExperiment[]> {
    if (!this.enabled || !this.client) {
      logger.warn('MLFlow is disabled, cannot list experiments');
      return [];
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/experiments/list');
      return response.data.experiments || [];
    } catch (error) {
      logger.error('Failed to list MLFlow experiments', { error });
      throw error;
    }
  }

  /**
   * Get a specific experiment by ID
   */
  async getExperiment(experimentId: string): Promise<MLFlowExperiment | null> {
    if (!this.enabled || !this.client) {
      return null;
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/experiments/get', {
        params: { experiment_id: experimentId },
      });
      return response.data.experiment;
    } catch (error) {
      logger.error('Failed to get MLFlow experiment', { error, experimentId });
      return null;
    }
  }

  /**
   * Get experiment by name
   */
  async getExperimentByName(experimentName: string): Promise<MLFlowExperiment | null> {
    if (!this.enabled || !this.client) {
      return null;
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/experiments/get-by-name', {
        params: { experiment_name: experimentName },
      });
      return response.data.experiment;
    } catch (error) {
      logger.error('Failed to get MLFlow experiment by name', { error, experimentName });
      return null;
    }
  }

  /**
   * List runs for a specific experiment
   */
  async listExperimentRuns(
    experimentId: string, 
    maxResults: number = 100
  ): Promise<MLFlowRun[]> {
    if (!this.enabled || !this.client) {
      logger.warn('MLFlow is disabled, cannot list experiment runs');
      return [];
    }

    try {
      const response = await this.client.post('/api/2.0/mlflow/runs/search', {
        experiment_ids: [experimentId],
        max_results: maxResults,
      });
      return response.data.runs || [];
    } catch (error) {
      logger.error('Failed to list MLFlow experiment runs', { error, experimentId });
      throw error;
    }
  }

  /**
   * Search runs across experiments with filters
   */
  async searchRuns(
    experimentIds: string[],
    filter?: string,
    maxResults: number = 100,
    orderBy?: string[]
  ): Promise<MLFlowRun[]> {
    if (!this.enabled || !this.client) {
      logger.warn('MLFlow is disabled, cannot search runs');
      return [];
    }

    try {
      const requestBody: Record<string, any> = {
        experiment_ids: experimentIds,
        max_results: maxResults,
      };

      if (filter) {
        requestBody.filter = filter;
      }

      if (orderBy && orderBy.length > 0) {
        requestBody.order_by = orderBy;
      }

      const response = await this.client.post('/api/2.0/mlflow/runs/search', requestBody);
      return response.data.runs || [];
    } catch (error) {
      logger.error('Failed to search MLFlow runs', { error, experimentIds, filter });
      throw error;
    }
  }

  /**
   * List all registered models from MLFlow
   */
  async listRegisteredModels(): Promise<MLFlowModel[]> {
    if (!this.enabled || !this.client) {
      logger.warn('MLFlow is disabled, cannot list registered models');
      return [];
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/registered-models/list');
      return response.data.registered_models || [];
    } catch (error) {
      logger.error('Failed to list MLFlow registered models', { error });
      throw error;
    }
  }

  /**
   * Get model version details from MLFlow
   */
  async getModelVersion(
    modelName: string, 
    version: string
  ): Promise<MLFlowModelVersion | null> {
    if (!this.enabled || !this.client) {
      return null;
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/model-versions/get', {
        params: { name: modelName, version },
      });
      return response.data.model_version;
    } catch (error) {
      logger.error('Failed to get MLFlow model version', { error, modelName, version });
      return null;
    }
  }

  /**
   * Get run metrics history
   */
  async getMetricHistory(runId: string, metricKey: string): Promise<Array<{
    key: string;
    value: number;
    timestamp: number;
    step: number;
  }>> {
    if (!this.enabled || !this.client) {
      return [];
    }

    try {
      const response = await this.client.get('/api/2.0/mlflow/metrics/get-history', {
        params: { run_id: runId, metric_key: metricKey },
      });
      return response.data.metrics || [];
    } catch (error) {
      logger.error('Failed to get MLFlow metric history', { error, runId, metricKey });
      return [];
    }
  }

  /**
   * Get tracking URI
   */
  getTrackingUri(): string {
    return config.mlflow.trackingUri;
  }
}

export default new MLFlowService();