import { Request, Response, NextFunction } from 'express';
import MLFlowService from '../services/MLFlowService';
import { logger } from '../utils/logger';

export class MLFlowController {
  async getStatus(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.json({
          success: true,
          data: {
            enabled: false,
            status: 'disabled',
            message: 'MLFlow integration is disabled',
          },
        });
        return;
      }

      const connected = await MLFlowService.testConnection();

      res.json({
        success: true,
        data: {
          enabled: true,
          connected,
          status: connected ? 'connected' : 'disconnected',
          message: connected 
            ? 'MLFlow integration is enabled and connected' 
            : 'MLFlow integration is enabled but connection failed',
        },
      });
    } catch (error) {
      logger.error('Error getting MLFlow status', { error });
      next(error);
    }
  }

  async syncExperiments(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to sync experiments',
        });
        return;
      }

      await MLFlowService.syncExperiments();

      res.json({
        success: true,
        message: 'MLFlow experiments sync completed successfully',
      });
    } catch (error) {
      logger.error('Error syncing MLFlow experiments', { error });
      next(error);
    }
  }

  async syncRegisteredModels(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to sync registered models',
        });
        return;
      }

      await MLFlowService.syncRegisteredModels();

      res.json({
        success: true,
        message: 'MLFlow registered models sync completed successfully',
      });
    } catch (error) {
      logger.error('Error syncing MLFlow registered models', { error });
      next(error);
    }
  }

  async syncAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to sync data',
        });
        return;
      }

      // Sync both experiments and registered models
      await Promise.all([
        MLFlowService.syncExperiments(),
        MLFlowService.syncRegisteredModels(),
      ]);

      res.json({
        success: true,
        message: 'MLFlow sync completed successfully (experiments and registered models)',
      });
    } catch (error) {
      logger.error('Error syncing all MLFlow data', { error });
      next(error);
    }
  }

  async getModelInfo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { modelName } = req.params;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to get model information',
        });
        return;
      }

      const modelInfo = await MLFlowService.getMLFlowModelInfo(modelName);

      if (!modelInfo) {
        res.status(404).json({
          error: 'Model not found',
          message: `MLFlow model '${modelName}' not found`,
        });
        return;
      }

      res.json({
        success: true,
        data: modelInfo,
      });
    } catch (error) {
      logger.error('Error getting MLFlow model info', { 
        error, 
        modelName: req.params.modelName 
      });
      next(error);
    }
  }

  async getRunInfo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { runId } = req.params;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to get run information',
        });
        return;
      }

      const runInfo = await MLFlowService.getMLFlowRunInfo(runId);

      if (!runInfo) {
        res.status(404).json({
          error: 'Run not found',
          message: `MLFlow run '${runId}' not found`,
        });
        return;
      }

      res.json({
        success: true,
        data: runInfo,
      });
    } catch (error) {
      logger.error('Error getting MLFlow run info', { 
        error, 
        runId: req.params.runId 
      });
      next(error);
    }
  }

  async listExperiments(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to list experiments',
        });
        return;
      }

      const experiments = await MLFlowService.listExperiments();

      res.json({
        success: true,
        data: experiments,
        count: experiments.length,
      });
    } catch (error) {
      logger.error('Error listing MLFlow experiments', { error });
      next(error);
    }
  }

  async getExperiment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { experimentId } = req.params;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to get experiment information',
        });
        return;
      }

      const experiment = await MLFlowService.getExperiment(experimentId);

      if (!experiment) {
        res.status(404).json({
          error: 'Experiment not found',
          message: `MLFlow experiment '${experimentId}' not found`,
        });
        return;
      }

      res.json({
        success: true,
        data: experiment,
      });
    } catch (error) {
      logger.error('Error getting MLFlow experiment', { 
        error, 
        experimentId: req.params.experimentId 
      });
      next(error);
    }
  }

  async getExperimentByName(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { experimentName } = req.params;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to get experiment information',
        });
        return;
      }

      const experiment = await MLFlowService.getExperimentByName(decodeURIComponent(experimentName));

      if (!experiment) {
        res.status(404).json({
          error: 'Experiment not found',
          message: `MLFlow experiment '${experimentName}' not found`,
        });
        return;
      }

      res.json({
        success: true,
        data: experiment,
      });
    } catch (error) {
      logger.error('Error getting MLFlow experiment by name', { 
        error, 
        experimentName: req.params.experimentName 
      });
      next(error);
    }
  }

  async listExperimentRuns(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { experimentId } = req.params;
      const maxResults = parseInt(req.query.maxResults as string) || 100;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to list experiment runs',
        });
        return;
      }

      const runs = await MLFlowService.listExperimentRuns(experimentId, maxResults);

      res.json({
        success: true,
        data: runs,
        count: runs.length,
      });
    } catch (error) {
      logger.error('Error listing MLFlow experiment runs', { 
        error, 
        experimentId: req.params.experimentId 
      });
      next(error);
    }
  }

  async searchRuns(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { experimentIds, filter, maxResults, orderBy } = req.body;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to search runs',
        });
        return;
      }

      if (!experimentIds || !Array.isArray(experimentIds) || experimentIds.length === 0) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'experimentIds array is required',
        });
        return;
      }

      const runs = await MLFlowService.searchRuns(
        experimentIds,
        filter,
        maxResults || 100,
        orderBy
      );

      res.json({
        success: true,
        data: runs,
        count: runs.length,
      });
    } catch (error) {
      logger.error('Error searching MLFlow runs', { error });
      next(error);
    }
  }

  async listRegisteredModels(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to list registered models',
        });
        return;
      }

      const models = await MLFlowService.listRegisteredModels();

      res.json({
        success: true,
        data: models,
        count: models.length,
      });
    } catch (error) {
      logger.error('Error listing MLFlow registered models', { error });
      next(error);
    }
  }

  async getModelVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { modelName, version } = req.params;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to get model version information',
        });
        return;
      }

      const modelVersion = await MLFlowService.getModelVersion(
        decodeURIComponent(modelName), 
        version
      );

      if (!modelVersion) {
        res.status(404).json({
          error: 'Model version not found',
          message: `MLFlow model version '${modelName}:${version}' not found`,
        });
        return;
      }

      res.json({
        success: true,
        data: modelVersion,
      });
    } catch (error) {
      logger.error('Error getting MLFlow model version', { 
        error, 
        modelName: req.params.modelName,
        version: req.params.version 
      });
      next(error);
    }
  }

  async getMetricHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { runId, metricKey } = req.params;
      
      const enabled = await MLFlowService.isEnabled();
      
      if (!enabled) {
        res.status(400).json({
          error: 'MLFlow integration is disabled',
          message: 'Enable MLFlow integration to get metric history',
        });
        return;
      }

      const metrics = await MLFlowService.getMetricHistory(runId, metricKey);

      res.json({
        success: true,
        data: metrics,
        count: metrics.length,
      });
    } catch (error) {
      logger.error('Error getting MLFlow metric history', { 
        error, 
        runId: req.params.runId,
        metricKey: req.params.metricKey 
      });
      next(error);
    }
  }

  async getTrackingUri(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enabled = await MLFlowService.isEnabled();
      
      res.json({
        success: true,
        data: {
          enabled,
          trackingUri: enabled ? MLFlowService.getTrackingUri() : null,
        },
      });
    } catch (error) {
      logger.error('Error getting MLFlow tracking URI', { error });
      next(error);
    }
  }
}

export default new MLFlowController();