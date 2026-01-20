import { Router } from 'express';
import ModelController from '../controllers/ModelController';
import ModelMetricsController from '../controllers/ModelMetricsController';
import MLFlowController from '../controllers/MLFlowController';
import {
  validateCreateModel,
  validateUpdateModel,
  validateUpdateModelStatus,
  validateCreateModelVersion,
  validateRecordMetrics,
  validateUpdateMetrics,
  validateUUIDParam,
  validateMetricsUUIDParam,
  validatePaginationQuery,
  validateModelFilters,
  validateMetricsFilters,
  validateSearchQuery,
} from '../middleware/validation';

const router = Router();

// MLFlow Integration Routes (placed first to avoid conflicts)

// GET /api/models/mlflow/status - Get MLFlow integration status
router.get('/mlflow/status', MLFlowController.getStatus);

// GET /api/models/mlflow/tracking-uri - Get MLFlow tracking URI
router.get('/mlflow/tracking-uri', MLFlowController.getTrackingUri);

// POST /api/models/mlflow/sync/experiments - Sync MLFlow experiments
router.post('/mlflow/sync/experiments', MLFlowController.syncExperiments);

// POST /api/models/mlflow/sync/models - Sync MLFlow registered models
router.post('/mlflow/sync/models', MLFlowController.syncRegisteredModels);

// POST /api/models/mlflow/sync/all - Sync all MLFlow data
router.post('/mlflow/sync/all', MLFlowController.syncAll);

// Experiment Tracking Routes

// GET /api/models/mlflow/experiments - List all experiments
router.get('/mlflow/experiments', MLFlowController.listExperiments);

// GET /api/models/mlflow/experiments/:experimentId - Get experiment by ID
router.get('/mlflow/experiments/:experimentId', MLFlowController.getExperiment);

// GET /api/models/mlflow/experiments/name/:experimentName - Get experiment by name
router.get('/mlflow/experiments/name/:experimentName', MLFlowController.getExperimentByName);

// GET /api/models/mlflow/experiments/:experimentId/runs - List runs for experiment
router.get('/mlflow/experiments/:experimentId/runs', MLFlowController.listExperimentRuns);

// POST /api/models/mlflow/runs/search - Search runs across experiments
router.post('/mlflow/runs/search', MLFlowController.searchRuns);

// GET /api/models/mlflow/runs/:runId - Get MLFlow run info
router.get('/mlflow/runs/:runId', MLFlowController.getRunInfo);

// GET /api/models/mlflow/runs/:runId/metrics/:metricKey/history - Get metric history for a run
router.get('/mlflow/runs/:runId/metrics/:metricKey/history', MLFlowController.getMetricHistory);

// Registered Models Routes

// GET /api/models/mlflow/registered-models - List all registered models
router.get('/mlflow/registered-models', MLFlowController.listRegisteredModels);

// GET /api/models/mlflow/models/:modelName - Get MLFlow model info
router.get('/mlflow/models/:modelName', MLFlowController.getModelInfo);

// GET /api/models/mlflow/models/:modelName/versions/:version - Get model version info
router.get('/mlflow/models/:modelName/versions/:version', MLFlowController.getModelVersion);

// Model Management Routes

// GET /api/models/search - Search models
router.get('/search', validateSearchQuery, validateModelFilters, ModelController.searchModels);

// GET /api/models/stats - Get model statistics
router.get('/stats', ModelController.getModelStats);

// GET /api/models - Get all models
router.get('/', validatePaginationQuery, validateModelFilters, ModelController.getModels);

// POST /api/models - Create a new model
router.post('/', validateCreateModel, ModelController.createModel);

// Individual Metrics Routes (placed before model ID routes to avoid conflicts)

// GET /api/models/metrics/:metricsId - Get specific metrics
router.get('/metrics/:metricsId', validateMetricsUUIDParam, ModelMetricsController.getMetrics);

// PUT /api/models/metrics/:metricsId - Update specific metrics
router.put('/metrics/:metricsId', validateMetricsUUIDParam, validateUpdateMetrics, ModelMetricsController.updateMetrics);

// DELETE /api/models/metrics/:metricsId - Delete specific metrics
router.delete('/metrics/:metricsId', validateMetricsUUIDParam, ModelMetricsController.deleteMetrics);

// Model-specific Routes

// GET /api/models/:id - Get model by ID
router.get('/:id', validateUUIDParam, ModelController.getModel);

// PUT /api/models/:id - Update model
router.put('/:id', validateUUIDParam, validateUpdateModel, ModelController.updateModel);

// DELETE /api/models/:id - Delete model
router.delete('/:id', validateUUIDParam, ModelController.deleteModel);

// PATCH /api/models/:id/status - Update model status
router.patch('/:id/status', validateUUIDParam, validateUpdateModelStatus, ModelController.updateModelStatus);

// GET /api/models/:id/versions - Get model versions
router.get('/:id/versions', validateUUIDParam, validatePaginationQuery, ModelController.getModelVersions);

// POST /api/models/:id/versions - Create model version
router.post('/:id/versions', validateUUIDParam, validateCreateModelVersion, ModelController.createModelVersion);

// Model Metrics Routes

// GET /api/models/:id/metrics - Get model metrics
router.get('/:id/metrics', validateUUIDParam, validatePaginationQuery, validateMetricsFilters, ModelMetricsController.getModelMetrics);

// POST /api/models/:id/metrics - Record model metrics
router.post('/:id/metrics', validateUUIDParam, validateRecordMetrics, ModelMetricsController.recordMetrics);

// GET /api/models/:id/metrics/latest - Get latest model metrics
router.get('/:id/metrics/latest', validateUUIDParam, ModelMetricsController.getLatestModelMetrics);

// GET /api/models/:id/metrics/history - Get metrics history
router.get('/:id/metrics/history', validateUUIDParam, validateMetricsFilters, ModelMetricsController.getMetricsHistory);

// GET /api/models/:id/metrics/aggregated - Get aggregated metrics
router.get('/:id/metrics/aggregated', validateUUIDParam, validateMetricsFilters, ModelMetricsController.getAggregatedMetrics);

// GET /api/models/:id/metrics/trend - Get metrics trend
router.get('/:id/metrics/trend', validateUUIDParam, validateMetricsFilters, ModelMetricsController.getMetricsTrend);

// GET /api/models/:id/metrics/compare - Compare version metrics
router.get('/:id/metrics/compare', validateUUIDParam, validateMetricsFilters, ModelMetricsController.compareVersionMetrics);

export default router;
