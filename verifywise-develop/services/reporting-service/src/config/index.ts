import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server Configuration
  port: parseInt(process.env.PORT || '3008', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  serviceName: process.env.SERVICE_NAME || 'reporting-service',

  // Database Configuration
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'reporting_service_db',
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    dialect: 'postgres' as const,
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
  },

  // Event Bus Configuration
  eventBus: {
    url: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
    exchange: process.env.RABBITMQ_EXCHANGE || 'verifywise_events',
  },

  // Service Registry Configuration
  serviceRegistry: {
    host: process.env.CONSUL_HOST || 'localhost',
    port: parseInt(process.env.CONSUL_PORT || '8500', 10),
    serviceId: process.env.SERVICE_ID || `${process.env.SERVICE_NAME || 'reporting-service'}-${process.env.HOSTNAME || 'local'}-${parseInt(process.env.PORT || '3008', 10)}`,
    serviceName: process.env.SERVICE_NAME || 'reporting-service',
    serviceHost: process.env.SERVICE_HOST || 'localhost',
    servicePort: parseInt(process.env.PORT || '3008', 10),
  },

  // Configuration Service
  configService: {
    url: process.env.CONFIG_SERVICE_URL || 'http://localhost:8888',
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-jwt-secret-key',
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },

  // Metrics Configuration
  metrics: {
    port: parseInt(process.env.METRICS_PORT || '9090', 10),
  },

  // External Service URLs
  services: {
    auth: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
    project: process.env.PROJECT_SERVICE_URL || 'http://localhost:3002',
    risk: process.env.RISK_SERVICE_URL || 'http://localhost:3003',
    model: process.env.MODEL_SERVICE_URL || 'http://localhost:3004',
    policy: process.env.POLICY_SERVICE_URL || 'http://localhost:3005',
    evaluation: process.env.EVALUATION_SERVICE_URL || 'http://localhost:3006',
    notification: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3007',
  },
};

export default config;