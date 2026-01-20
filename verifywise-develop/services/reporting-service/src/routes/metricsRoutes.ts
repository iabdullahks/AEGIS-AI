import { Router } from 'express';
import MetricsController from '../controllers/MetricsController';

const router = Router();
const metricsController = new MetricsController();

// Metrics operations
router.post('/', metricsController.recordMetric);
router.get('/', metricsController.getMetrics);
router.get('/summary', metricsController.getMetricSummary);

// Metrics analysis
router.post('/aggregations', metricsController.getMetricAggregations);
router.post('/trends', metricsController.getTrendAnalysis);

// Metrics by source and tags
router.get('/source/:source', metricsController.getMetricsBySource);
router.get('/tags', metricsController.getMetricsByTags);

// Metrics maintenance
router.post('/calculate', metricsController.calculateCustomMetrics);
router.delete('/cleanup', metricsController.deleteOldMetrics);

export default router;