import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import logger from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { connectDatabase } from './config/database';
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
import projectRoutes from './routes/projectRoutes';
import milestoneRoutes from './routes/milestoneRoutes';
import assessmentRoutes from './routes/assessmentRoutes';
import taskRoutes from './routes/taskRoutes';
import complianceRecordRoutes from './routes/complianceRecordRoutes';

const app: Application = express();

// Middleware
app.use(helmet());
app.use(cors({ origin: config.cors.origin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Add distributed tracing middleware
app.use(tracingMiddleware('project-service'));

// Add metrics middleware
app.use(metricsMiddleware());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'project-service',
    timestamp: new Date().toISOString(),
  });
});

// Metrics endpoint for Prometheus
app.get('/metrics', async (_req, res) => {
  try {
    const metrics = await getMetrics();
    res.set('Content-Type', getMetricsContentType());
    res.send(metrics);
  } catch (error) {
    logger.error('Failed to get metrics:', error);
    res.status(500).send('Failed to get metrics');
  }
});

// Routes
app.use('/api/projects', projectRoutes);
app.use('/api/milestones', milestoneRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/compliance-records', complianceRecordRoutes);

// Error handling middleware (must be last)
app.use(errorHandler);

// Initialize database and start server
const startServer = async () => {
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
      logger.warn('Failed to register with Service Registry', { error });
      setServiceRegistryConnectionStatus(false);
    }

    // Initialize event publisher
    try {
      await eventPublisher.connect();
      logger.info('Event publisher connected successfully');
      setEventBusConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to connect event publisher, continuing without events', { error });
      setEventBusConnectionStatus(false);
    }

    // Initialize event subscriber
    try {
      await eventSubscriber.connect();
      logger.info('Event subscriber connected successfully');
    } catch (error) {
      logger.warn('Failed to connect event subscriber, continuing without event consumption', { error });
    }

    // Start server
    const PORT = config.server.port;
    app.listen(PORT, () => {
      logger.info(`Project Service started on port ${PORT}`);
      logger.info(`Environment: ${config.server.env}`);
      logger.info('Infrastructure services integration complete');
      setServiceHealthStatus(true);
    });
  } catch (error) {
    logger.error('Failed to start server', { error });
    setServiceHealthStatus(false);
    process.exit(1);
  }
};

// Graceful shutdown
const gracefulShutdown = async (signal: string) => {
  logger.info(`${signal} received, shutting down gracefully`);
  setServiceHealthStatus(false);
  
  try {
    // Deregister from Service Registry
    await serviceRegistry.deregister();
    logger.info('Service deregistered from Service Registry');
  } catch (error) {
    logger.error('Error deregistering from Service Registry', { error });
  }

  try {
    // Close event connections
    await eventPublisher.close();
    await eventSubscriber.close();
    logger.info('Event connections closed');
    setEventBusConnectionStatus(false);
  } catch (error) {
    logger.error('Error closing event connections', { error });
  }
  
  // Set connection statuses to disconnected
  setDatabaseConnectionStatus(false);
  setServiceRegistryConnectionStatus(false);
  
  process.exit(0);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();

export default app;
