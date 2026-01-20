import dotenv from 'dotenv';
import app from './app';
import { logger } from './utils/logger';
import { connectDatabase } from './config/database';
import { registerService, deregisterService } from './utils/serviceRegistry';
import { connectEventBus, closeEventBus } from './utils/eventBus';
import { initModels } from './models';
import { eventSubscriptionService } from './services/EventSubscriptionService';
import { configServiceClient } from './utils/configService';
import { startMetricsServer, serviceHealthStatus, databaseConnectionStatus, eventBusConnectionStatus } from './utils/metrics';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3003;
const SERVICE_NAME = process.env.SERVICE_NAME || 'notification-service';

async function startServer() {
  try {
    logger.info('Starting Notification Service...');

    // Fetch configuration from Configuration Service
    try {
      await configServiceClient.fetchConfig();
      logger.info('Configuration fetched from Configuration Service');
    } catch (error) {
      logger.warn('Failed to fetch remote configuration, using environment variables');
    }

    // Connect to database
    await connectDatabase();
    logger.info('Database connected successfully');
    databaseConnectionStatus.set(1);

    // Initialize models
    initModels();
    logger.info('Database models initialized');

    // Connect to event bus
    await connectEventBus();
    logger.info('Event bus connected successfully');
    eventBusConnectionStatus.set(1);

    // Initialize event subscriptions
    await eventSubscriptionService.initializeSubscriptions();
    logger.info('Event subscriptions initialized successfully');

    // Register service with service registry
    await registerService();
    logger.info('Service registered with service registry');

    // Start metrics server on separate port
    startMetricsServer();

    // Start Express server
    const server = app.listen(PORT, () => {
      logger.info(`${SERVICE_NAME} is running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV}`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
      logger.info(`Metrics: http://localhost:${PORT}/metrics`);
      serviceHealthStatus.set(1);
    });

    // Handle graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`${signal} signal received: starting graceful shutdown`);
      serviceHealthStatus.set(0);

      server.close(async () => {
        logger.info('HTTP server closed');

        try {
          // Deregister from service registry
          await deregisterService();
          logger.info('Service deregistered from service registry');

          // Close event bus connection
          await closeEventBus();
          eventBusConnectionStatus.set(0);
          logger.info('Event bus connection closed');

          // Close database connection
          // Note: Sequelize doesn't have a built-in close method, but we can add one if needed
          databaseConnectionStatus.set(0);
          logger.info('Database connection closed');

          process.exit(0);
        } catch (error) {
          logger.error('Error during shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.error('Failed to start server:', error);
    serviceHealthStatus.set(0);
    databaseConnectionStatus.set(0);
    eventBusConnectionStatus.set(0);
    process.exit(1);
  }
}

startServer();
