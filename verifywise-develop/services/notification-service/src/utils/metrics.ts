import express, { Request, Response } from 'express';
import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';
import { config } from '../config';
import { logger } from './logger';

// Create a Registry
export const register = new Registry();

// Add default metrics (CPU, memory, etc.)
collectDefaultMetrics({
  register,
  prefix: 'notification_service_',
});

// Custom metrics

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: 'notification_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'notification_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Email metrics
export const emailsSentTotal = new Counter({
  name: 'notification_service_emails_sent_total',
  help: 'Total number of emails sent',
  labelNames: ['provider', 'status'],
  registers: [register],
});

export const emailSendDuration = new Histogram({
  name: 'notification_service_email_send_duration_seconds',
  help: 'Duration of email sending operations',
  labelNames: ['provider'],
  buckets: [0.5, 1, 2, 5, 10],
  registers: [register],
});

// Slack metrics
export const slackMessagesSentTotal = new Counter({
  name: 'notification_service_slack_messages_sent_total',
  help: 'Total number of Slack messages sent',
  labelNames: ['status'],
  registers: [register],
});

// Webhook metrics
export const webhooksTriggeredTotal = new Counter({
  name: 'notification_service_webhooks_triggered_total',
  help: 'Total number of webhooks triggered',
  labelNames: ['status'],
  registers: [register],
});

export const webhookExecutionDuration = new Histogram({
  name: 'notification_service_webhook_execution_duration_seconds',
  help: 'Duration of webhook execution',
  buckets: [0.5, 1, 2, 5, 10],
  registers: [register],
});

// Event metrics
export const eventsReceivedTotal = new Counter({
  name: 'notification_service_events_received_total',
  help: 'Total number of events received',
  labelNames: ['event_type'],
  registers: [register],
});

export const eventsProcessedTotal = new Counter({
  name: 'notification_service_events_processed_total',
  help: 'Total number of events processed',
  labelNames: ['event_type', 'status'],
  registers: [register],
});

export const eventProcessingDuration = new Histogram({
  name: 'notification_service_event_processing_duration_seconds',
  help: 'Duration of event processing',
  labelNames: ['event_type'],
  buckets: [0.1, 0.5, 1, 2, 5],
  registers: [register],
});

// Automation rule metrics
export const automationRulesExecutedTotal = new Counter({
  name: 'notification_service_automation_rules_executed_total',
  help: 'Total number of automation rules executed',
  labelNames: ['rule_id', 'status'],
  registers: [register],
});

// Database metrics
export const databaseQueriesTotal = new Counter({
  name: 'notification_service_database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
  registers: [register],
});

export const databaseQueryDuration = new Histogram({
  name: 'notification_service_database_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service health metrics
export const serviceHealthStatus = new Gauge({
  name: 'notification_service_health_status',
  help: 'Service health status (1 = healthy, 0 = unhealthy)',
  registers: [register],
});

export const databaseConnectionStatus = new Gauge({
  name: 'notification_service_database_connection_status',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const eventBusConnectionStatus = new Gauge({
  name: 'notification_service_event_bus_connection_status',
  help: 'Event bus connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

// Initialize health status
serviceHealthStatus.set(1);

/**
 * Express middleware to track HTTP metrics
 */
export function metricsMiddleware() {
  return (req: Request, res: Response, next: Function) => {
    const start = Date.now();

    // Track response
    res.on('finish', () => {
      const duration = (Date.now() - start) / 1000;
      const route = req.route?.path || req.path;

      httpRequestDuration.observe(
        {
          method: req.method,
          route,
          status_code: res.statusCode,
        },
        duration
      );

      httpRequestTotal.inc({
        method: req.method,
        route,
        status_code: res.statusCode,
      });
    });

    next();
  };
}

/**
 * Create metrics endpoint
 */
export function createMetricsEndpoint(): express.Router {
  const router = express.Router();

  router.get('/metrics', async (_req: Request, res: Response) => {
    try {
      res.set('Content-Type', register.contentType);
      const metrics = await register.metrics();
      res.end(metrics);
    } catch (error) {
      logger.error('Error generating metrics:', error);
      res.status(500).end();
    }
  });

  return router;
}

/**
 * Start metrics server on separate port
 */
export function startMetricsServer(): void {
  if (!config.monitoring.enableMetrics) {
    logger.info('Metrics collection is disabled');
    return;
  }

  const app = express();
  app.use(createMetricsEndpoint());

  app.listen(config.monitoring.metricsPort, () => {
    logger.info(`Metrics server listening on port ${config.monitoring.metricsPort}`);
    logger.info(`Metrics available at http://localhost:${config.monitoring.metricsPort}/metrics`);
  });
}

/**
 * Helper function to track email sending
 */
export function trackEmailSent(provider: string, success: boolean): void {
  emailsSentTotal.inc({
    provider,
    status: success ? 'success' : 'failure',
  });
}

/**
 * Helper function to track Slack message
 */
export function trackSlackMessage(success: boolean): void {
  slackMessagesSentTotal.inc({
    status: success ? 'success' : 'failure',
  });
}

/**
 * Helper function to track webhook
 */
export function trackWebhook(success: boolean): void {
  webhooksTriggeredTotal.inc({
    status: success ? 'success' : 'failure',
  });
}

/**
 * Helper function to track event
 */
export function trackEvent(eventType: string, success: boolean): void {
  eventsProcessedTotal.inc({
    event_type: eventType,
    status: success ? 'success' : 'failure',
  });
}

/**
 * Helper function to track automation rule execution
 */
export function trackAutomationRule(ruleId: string, success: boolean): void {
  automationRulesExecutedTotal.inc({
    rule_id: ruleId,
    status: success ? 'success' : 'failure',
  });
}
