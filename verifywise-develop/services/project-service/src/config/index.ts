import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3003', 10),
    env: process.env.NODE_ENV || 'development',
  },
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'project_service_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
    exchange: process.env.RABBITMQ_EXCHANGE || 'verifywise_events',
  },
  serviceRegistry: {
    host: process.env.CONSUL_HOST || 'localhost',
    port: parseInt(process.env.CONSUL_PORT || '8500', 10),
    serviceName: process.env.SERVICE_NAME || 'project-service',
    serviceId: process.env.SERVICE_ID || 'project-service-1',
    serviceHost: process.env.SERVICE_HOST || 'localhost',
    servicePort: parseInt(process.env.PORT || '3003', 10),
  },
  configService: {
    host: process.env.CONFIG_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.CONFIG_SERVICE_PORT || '8500', 10),
    url: process.env.CONFIG_SERVICE_URL || 'http://localhost:8888',
  },
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  },
};
