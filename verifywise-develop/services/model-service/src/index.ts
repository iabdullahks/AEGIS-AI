import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { config } from './config';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { tracingMiddleware } from './utils/tracing';
import { metricsMiddleware, setDatabaseConnectionStatus, setServiceRegistryConnectionStatus, setEventBusConnectionStatus, setServiceHealthStatus } from './utils/metrics';
import modelRoutes from './routes/modelRoutes';
import healthRoutes from './routes/healthRoutes';
import metricsRoutes from './routes/metricsRoutes';
import { sequelize } from './config/database';
import { serviceRegistry } from './utils/serviceRegistry';
import { configService } from './utils/configService';
import { eventSubscriber } from './utils/eventSubscriber';
// Import models to initialize them
import './models';

dotenv.config();

const app = express();

// Middleware - order matters!
app.use(helmet());
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Add tracing middleware (before request logger)
app.use(tracingMiddleware('model-service'));

// Add metrics middleware
app.use(metricsMiddleware());

// Request logger (after tracing so it has correlation IDs)
app.use(requestLogger);

// Routes
app.use('/api/health', healthRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api/models', modelRoutes);

// Error handling
app.use(errorHandler);

const PORT = config.port;

async function startServer() {
  try {
    logger.info('Starting Model Service...');
    
    // Initialize database
    logger.info('Connecting to database...');
    await sequelize.authenticate();
    logger.info('Database connection established');
    setDatabaseConnectionStatus(true);
    
    // Sync database models (in development)
    if (config.nodeEnv === 'development') {
      await sequelize.sync({ alter: true });
      logger.info('Database models synchronized');
    }
    
    // Register with service registry
    logger.info('Registering with service registry...');
    try {
      await serviceRegistry.register();
      logger.info('Service registered with service registry');
      setServiceRegistryConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to register with service registry, continuing anyway', { error });
      setServiceRegistryConnectionStatus(false);
    }
    
    // Load configuration from config service
    logger.info('Loading configuration from config service...');
    try {
      await configService.loadConfig();
      logger.info('Configuration loaded from config service');
    } catch (error) {
      logger.warn('Failed to load configuration from config service, using defaults', { error });
    }
    
    // Subscribe to events
    logger.info('Initializing event subscriptions...');
    try {
      await eventSubscriber.subscribe();
      logger.info('Event subscriptions initialized');
      setEventBusConnectionStatus(true);
    } catch (error) {
      logger.warn('Failed to initialize event subscriptions, continuing anyway', { error });
      setEventBusConnectionStatus(false);
    }
    
    // Start server
    app.listen(PORT, () => {
      logger.info(`Model Service listening on port ${PORT}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info('Service is ready to accept requests');
      setServiceHealthStatus(true);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    setServiceHealthStatus(false);
    process.exit(1);
  }
}

// Graceful shutdown
async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down gracefully`);
  setServiceHealthStatus(false);
  
  try {
    // Deregister from service registry
    await serviceRegistry.deregister();
    logger.info('Service deregistered from service registry');
  } catch (error) {
    logger.error('Error deregistering from service registry:', error);
  }
  
  try {
    // Close database connection
    await sequelize.close();
    logger.info('Database connection closed');
  } catch (error) {
    logger.error('Error closing database connection:', error);
  }
  
  logger.info('Shutdown complete');
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  setServiceHealthStatus(false);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection at:', { promise, reason });
  setServiceHealthStatus(false);
  process.exit(1);
});

startServer();
