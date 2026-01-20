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
    name: process.env.DB_NAME || 'risk_service_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    poolMax: parseInt(process.env.DB_POOL_MAX || '20', 10),
    poolMin: parseInt(process.env.DB_POOL_MIN || '5', 10),
  },

  // Service Registry
  serviceRegistry: {
    host: process.env.SERVICE_REGISTRY_HOST || 'localhost',
    port: parseInt(process.env.SERVICE_REGISTRY_PORT || '8500', 10),
    serviceName: process.env.SERVICE_NAME || 'risk-service',
    serviceId: process.env.SERVICE_ID || 'risk-service-1',
    serviceHost: process.env.SERVICE_HOST || 'localhost',
    servicePort: parseInt(process.env.SERVICE_PORT || '3003', 10),
  },

  // Configuration Service
  configService: {
    host: process.env.CONFIG_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.CONFIG_SERVICE_PORT || '8500', 10),
    prefix: process.env.CONFIG_SERVICE_PREFIX || 'verifywise/risk-service',
  },

  // Event Bus (RabbitMQ)
  eventBus: {
    host: process.env.RABBITMQ_HOST || 'localhost',
    port: parseInt(process.env.RABBITMQ_PORT || '5672', 10),
    user: process.env.RABBITMQ_USER || 'guest',
    password: process.env.RABBITMQ_PASSWORD || 'guest',
    vhost: process.env.RABBITMQ_VHOST || '/',
    exchange: process.env.RABBITMQ_EXCHANGE || 'verifywise.events',
  },

  // Redis Cache
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },

  // External Risk Repositories
  externalRiskRepos: {
    mitUrl: process.env.MIT_RISK_REPO_URL || '',
    ibmUrl: process.env.IBM_RISK_REPO_URL || '',
    apiKey: process.env.RISK_REPO_API_KEY || '',
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },

  // Monitoring
  monitoring: {
    prometheusPort: parseInt(process.env.PROMETHEUS_PORT || '9090', 10),
    jaegerAgentHost: process.env.JAEGER_AGENT_HOST || 'localhost',
    jaegerAgentPort: parseInt(process.env.JAEGER_AGENT_PORT || '6831', 10),
  },

  // Security
  security: {
    jwtSecret: process.env.JWT_SECRET || 'your-jwt-secret-here',
    apiRateLimit: parseInt(process.env.API_RATE_LIMIT || '100', 10),
  },
};

export default config;
