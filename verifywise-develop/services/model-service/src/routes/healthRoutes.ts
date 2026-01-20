import { Router, Request, Response } from 'express';
import { sequelize } from '../config/database';
import { logger } from '../utils/logger';
import { config } from '../config';
import axios from 'axios';

const router = Router();

/**
 * Health check endpoint
 * Returns service health status and dependencies
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    const healthChecks = await Promise.allSettled([
      // Check database connection
      sequelize.authenticate(),
      // Check service registry connection
      checkServiceRegistry(),
      // Check event bus connection
      checkEventBus(),
    ]);

    const databaseStatus = healthChecks[0].status === 'fulfilled' ? 'connected' : 'disconnected';
    const serviceRegistryStatus = healthChecks[1].status === 'fulfilled' ? 'connected' : 'disconnected';
    const eventBusStatus = healthChecks[2].status === 'fulfilled' ? 'connected' : 'disconnected';

    const isHealthy = healthChecks.every(check => check.status === 'fulfilled');

    const healthStatus = {
      status: isHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      service: 'model-service',
      version: '1.0.0',
      dependencies: {
        database: databaseStatus,
        serviceRegistry: serviceRegistryStatus,
        eventBus: eventBusStatus,
      },
    };

    const statusCode = isHealthy ? 200 : 503;
    res.status(statusCode).json(healthStatus);
  } catch (error) {
    logger.error('Health check failed:', error);
    
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'model-service',
      version: '1.0.0',
      dependencies: {
        database: 'unknown',
        serviceRegistry: 'unknown',
        eventBus: 'unknown',
      },
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Readiness check endpoint
 * Returns whether service is ready to accept traffic
 */
router.get('/ready', async (_req: Request, res: Response) => {
  try {
    // Check critical dependencies
    await sequelize.authenticate();
    res.status(200).json({ ready: true });
  } catch (error) {
    res.status(503).json({ ready: false });
  }
});

/**
 * Liveness check endpoint
 * Returns whether service is alive
 */
router.get('/live', (_req: Request, res: Response) => {
  res.status(200).json({ alive: true });
});

/**
 * Check service registry connection
 */
async function checkServiceRegistry(): Promise<void> {
  try {
    const consulUrl = `http://${config.serviceRegistry.host}:${config.serviceRegistry.port}`;
    await axios.get(`${consulUrl}/v1/status/leader`, { timeout: 2000 });
  } catch (error) {
    throw new Error('Service registry unavailable');
  }
}

/**
 * Check event bus connection
 */
async function checkEventBus(): Promise<void> {
  try {
    const rabbitMqUrl = `http://${config.eventBus.host}:15672/api/overview`;
    await axios.get(rabbitMqUrl, {
      timeout: 2000,
      auth: {
        username: config.eventBus.user,
        password: config.eventBus.password,
      },
    });
  } catch (error) {
    throw new Error('Event bus unavailable');
  }
}

export default router;
