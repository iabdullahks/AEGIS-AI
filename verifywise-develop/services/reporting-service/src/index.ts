import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import logger from './utils/logger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import sequelize from './config/database';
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

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Add distributed tracing middleware
app.use(tracingMiddleware(config.serviceName));

// Add metrics middleware
app.use(metricsMiddleware());

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  try {
    const metrics = await getMetrics();
    res.set('Content-Type', getMetricsContentType());
    res.send(metrics);
  } catch (error) {
    logger.error('Failed to get metrics:', error);
    res.status(500).json({ error: 'Failed to get metrics' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  const subscriptionStats = eventSubscriber.getSubscriptionStats();
  
  res.status(200).json({
    status: 'healthy',
    service: config.serviceName,
    serviceId: serviceRegistry.getServiceId(),
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    eventSubscription: {
      isConnected: subscriptionStats.isConnected,
      subscribedEventTypes: subscriptionStats.subscribedEventTypes,
      reconnectAttempts: subscriptionStats.reconnectAttempts,
    },
    infrastructure: {
      database: 'connected', // Will be updated based on actual status
      serviceRegistry: 'connected', // Will be updated based on actual status
      eventBus: subscriptionStats.isConnected ? 'connected' : 'disconnected',
    },
  });
});

// Import routes
import dashboardRoutes from './routes/dashboardRoutes';
import reportRoutes from './routes/reportRoutes';
import reportTemplateRoutes from './routes/reportTemplateRoutes';
import activityLogRoutes from './routes/activityLogRoutes';
import metricsRoutes from './routes/metricsRoutes';

// API routes
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/report-templates', reportTemplateRoutes);
app.use('/api/activity-logs', activityLogRoutes);
app.use('/api/metrics', metricsRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Database connection and server startup
const startServer = async () => {
  try {
    // Load configuration from Configuration Service
    logger.info('Loading configuration from Configuration Service...');
    try {
      await configService.loadConfig();
      logger.info('Configuration loaded successfully');
    } catch (error) {
      logger.warn('Failed to load configuration from Configuration Service, using defaults:', error);
    }

    // Test database connection
    await sequelize.authenticate();
    logger.info('Database connection established successfully');
    setDatabaseConnectionStatus(true);

    // Sync database models (in development)
    if (config.nodeEnv === 'development') {
      await sequelize.sync({ alter: true });
      logger.info('Database models synchronized');
    }

    // Register with Service Registry
    logger.info('Registering with Service Registry...');
    try {
      await serviceRegistry.register();
      logger.info('Service registered successfully');
      setServiceRegistryConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to register with Service Registry, continuing without it:', error);
      setServiceRegistryConnectionStatus(false);
    }

    // Initialize event subscriber
    try {
      await eventSubscriber.connect();
      logger.info('Event subscriber initialized successfully');
      setEventBusConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to initialize event subscriber, continuing without it:', error);
      setEventBusConnectionStatus(false);
    }

    // Set service as healthy
    setServiceHealthStatus(true);

    // Start server
    app.listen(config.port, () => {
      logger.info(`${config.serviceName} is running on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info(`Service ID: ${serviceRegistry.getServiceId()}`);
      logger.info(`Metrics available at: http://localhost:${config.port}/metrics`);
      logger.info(`Health check available at: http://localhost:${config.port}/health`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    setServiceHealthStatus(false);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  setServiceHealthStatus(false);
  
  try {
    await serviceRegistry.deregister();
    logger.info('Service deregistered from Service Registry');
  } catch (error) {
    logger.error('Failed to deregister service:', error);
  }
  
  await eventSubscriber.close();
  await sequelize.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  setServiceHealthStatus(false);
  
  try {
    await serviceRegistry.deregister();
    logger.info('Service deregistered from Service Registry');
  } catch (error) {
    logger.error('Failed to deregister service:', error);
  }
  
  await eventSubscriber.close();
  await sequelize.close();
  process.exit(0);
});

startServer();