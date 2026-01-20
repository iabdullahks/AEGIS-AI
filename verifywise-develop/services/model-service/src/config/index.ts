import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3003', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Database
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'model_service_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  
  // Service Registry (Consul)
  serviceRegistry: {
    host: process.env.SERVICE_REGISTRY_HOST || 'localhost',
    port: parseInt(process.env.SERVICE_REGISTRY_PORT || '8500', 10),
    serviceName: process.env.SERVICE_NAME || 'model-service',
    serviceId: process.env.SERVICE_ID || 'model-service-1',
  },
  
  // Configuration Service (Consul KV)
  configService: {
    host: process.env.CONFIG_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.CONFIG_SERVICE_PORT || '8500', 10),
  },
  
  // Event Bus (RabbitMQ)
  eventBus: {
    host: process.env.RABBITMQ_HOST || 'localhost',
    port: parseInt(process.env.RABBITMQ_PORT || '5672', 10),
    user: process.env.RABBITMQ_USER || 'guest',
    password: process.env.RABBITMQ_PASSWORD || 'guest',
    vhost: process.env.RABBITMQ_VHOST || '/',
  },
  
  // MLFlow
  mlflow: {
    trackingUri: process.env.MLFLOW_TRACKING_URI || 'http://localhost:5000',
    enabled: process.env.MLFLOW_ENABLED === 'true',
  },
  
  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
  
  // CORS
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },
};
