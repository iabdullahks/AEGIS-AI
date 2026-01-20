import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { logger } from './utils/logger';
import { tracingMiddleware } from './utils/tracing';
import { metricsMiddleware, createMetricsEndpoint } from './utils/metrics';
import { config } from './config';

const app: Application = express();

// Security middleware
app.use(helmet());
app.use(cors());

// Distributed tracing middleware (must be early in the chain)
app.use(tracingMiddleware(config.serviceName));

// Metrics middleware
app.use(metricsMiddleware());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    service: 'notification-service',
    timestamp: new Date().toISOString(),
  });
});

// Ready check endpoint
app.get('/ready', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ready',
    service: 'notification-service',
    timestamp: new Date().toISOString(),
  });
});

// Metrics endpoint
app.use(createMetricsEndpoint());

// API routes
import webhookRoutes from './routes/webhookRoutes';
import automationRuleRoutes from './routes/automationRuleRoutes';

app.use('/api/webhooks', webhookRoutes);
app.use('/api/automation-rules', automationRuleRoutes);
// app.use('/api/notifications', notificationRoutes);
// app.use('/api/integrations', integrationRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
  });
});

// Error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
  });
});

export default app;
