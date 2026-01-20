import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import logger from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { connectDatabase, closeDatabase } from './config/database';
import { config } from './config';
import { eventPublisher } from './utils/eventPublisher';
import { eventSubscriber } from './utils/eventSubscriber';
import { serviceRegistry } from './utils/serviceRegistry';
import { configService } from './utils/configService';
import { tracingMiddleware } from './utils/tracing';
import { 
  metricsMiddleware, 
  getMetrics, 
  getMetricsContentType,
  setDatabaseConnectionStatus,
  setServiceRegistryConnectionStatus,
  setEventBusConnectionStatus,
  setServiceHealthStatus
} from './utils/metrics';

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3007;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Distributed tracing middleware
app.use(tracingMiddleware('policy-service'));

// Metrics middleware
app.use(metricsMiddleware());

// Request logging middleware
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    method: req.method,
    path: req.path,
    query: req.query
  });
  next();
});

// Health check endpoint
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'policy-service',
    timestamp: new Date().toISOString(),
  });
});

// Metrics endpoint
app.get('/metrics', async (_req, res) => {
  try {
    res.set('Content-Type', getMetricsContentType());
    const metrics = await getMetrics();
    res.send(metrics);
  } catch (error) {
    logger.error('Failed to get metrics:', error);
    res.status(500).json({ error: 'Failed to get metrics' });
  }
});

// Ready check endpoint
app.get('/ready', async (_req, res) => {
  try {
    // Check database connection
    await connectDatabase();
    
    res.status(200).json({
      status: 'ready',
      service: 'policy-service',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'not ready',
      service: 'policy-service',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    });
  }
});

// API Routes
import policyRoutes from './routes/policyRoutes';
import policyTemplateRoutes from './routes/policyTemplateRoutes';
import complianceFrameworkRoutes from './routes/complianceFrameworkRoutes';
import policyDistributionRoutes from './routes/policyDistributionRoutes';

app.use('/api/policies', policyRoutes);
app.use('/api/policy-templates', policyTemplateRoutes);
app.use('/api/compliance-frameworks', complianceFrameworkRoutes);
app.use('/api/policy-distribution', policyDistributionRoutes);

// Error handling middleware (must be last)
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
  try {
    // Load configuration from Configuration Service
    try {
      await configService.loadConfig();
      logger.info('Configuration loaded from Configuration Service');
    } catch (error) {
      logger.warn('Failed to load configuration from Configuration Service, using defaults', { error });
    }

    // Connect to database
    await connectDatabase();
    logger.info('Database connected successfully');
    setDatabaseConnectionStatus(true);

    // Register with Service Registry
    try {
      await serviceRegistry.register();
      logger.info('Service registered with Service Registry');
      setServiceRegistryConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to register with Service Registry, will retry', { error });
      setServiceRegistryConnectionStatus(false);
    }

    // Connect to event bus
    try {
      await eventPublisher.connect();
      logger.info('Event publisher connected successfully');
      setEventBusConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to connect event publisher, will retry on first publish', { error });
      setEventBusConnectionStatus(false);
    }

    // Subscribe to events
    try {
      await eventSubscriber.connect();
      await eventSubscriber.subscribe();
      logger.info('Event subscriber connected and subscribed successfully');
    } catch (error) {
      logger.warn('Failed to connect event subscriber, will retry automatically', { error });
    }

    // Start HTTP server
    const server = app.listen(PORT, () => {
      logger.info(`Policy Service started on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`Service ID: ${config.serviceRegistry.serviceId}`);
      logger.info(`Service Name: ${config.serviceRegistry.serviceName}`);
      logger.info(`Metrics endpoint: http://localhost:${PORT}/metrics`);
      logger.info(`Health endpoint: http://localhost:${PORT}/health`);
      setServiceHealthStatus(true);
    });

    // Graceful shutdown
    const shutdown = async () => {
      logger.info('Shutdown signal received: closing HTTP server');
      setServiceHealthStatus(false);
      
      server.close(async () => {
        logger.info('HTTP server closed');
        
        try {
          // Deregister from Service Registry
          await serviceRegistry.deregister();
          logger.info('Service deregistered from Service Registry');
          
          // Close event bus connections
          await eventPublisher.close();
          logger.info('Event publisher closed');
          
          await eventSubscriber.close();
          logger.info('Event subscriber closed');
          
          await closeDatabase();
          logger.info('Database connection closed');
          
          process.exit(0);
        } catch (error) {
          logger.error('Error during shutdown:', error);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

  } catch (error) {
    logger.error('Failed to start server:', error);
    setServiceHealthStatus(false);
    process.exit(1);
  }
}

// Start the server
startServer();

export default app;
