import { Router, Request, Response } from 'express';
import { getMetrics, getMetricsContentType } from '../utils/metrics';

const router = Router();

/**
 * Prometheus metrics endpoint
 * Returns metrics in Prometheus format
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    const metrics = await getMetrics();
    res.set('Content-Type', getMetricsContentType());
    res.send(metrics);
  } catch (error) {
    res.status(500).send('Error collecting metrics');
  }
});

export default router;
