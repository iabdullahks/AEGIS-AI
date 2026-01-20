/**
 * Prometheus Metrics for Model Service
 * Handles metrics collection and exposure for monitoring
 */
import { Request, Response, NextFunction } from 'express';
import { Registry, Counter, Histogram, Gauge } from 'prom-client';

// Create a custom registry
export const register = new Registry();

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: 'model_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'model_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Model operation metrics
export const modelsCreatedTotal = new Counter({
  name: 'model_service_models_created_total',
  help: 'Total number of models created',
  registers: [register],
});

export const modelsUpdatedTotal = new Counter({
  name: 'model_service_models_updated_total',
  help: 'Total number of models updated',
  registers: [register],
});

export const modelsDeletedTotal = new Counter({
  name: 'model_service_models_deleted_total',
  help: 'Total number of models deleted',
  registers: [register],
});

export const modelVersionsCreatedTotal = new Counter({
  name: 'model_service_model_versions_created_total',
  help: 'Total number of model versions created',
  registers: [register],
});

export const modelMetricsRecordedTotal = new Counter({
  name: 'model_service_model_metrics_recorded_total',
  help: 'Total number of model metrics recorded',
  registers: [register],
});

// MLFlow integration metrics
export const mlflowSyncTotal = new Counter({
  name: 'model_service_mlflow_sync_total',
  help: 'Total number of MLFlow sync operations',
  labelNames: ['status'],
  registers: [register],
});

export const mlflowSyncDuration = new Histogram({
  name: 'model_service_mlflow_sync_duration_seconds',
  help: 'Duration of MLFlow sync operations',
  buckets: [1, 5, 10, 30, 60],
  registers: [register],
});

// Event metrics
export const eventsPublishedTotal = new Counter({
  name: 'model_service_events_published_total',
  help: 'Total number of events published',
  labelNames: ['event_type'],
  registers: [register],
});

export const eventsConsumedTotal = new Counter({
  name: 'model_service_events_consumed_total',
  help: 'Total number of events consumed',
  labelNames: ['event_type'],
  registers: [register],
});

// Database metrics
export const databaseQueriesTotal = new Counter({
  name: 'model_service_database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
  registers: [register],
});

export const databaseQueryDuration = new Histogram({
  name: 'model_service_database_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service health metrics
export const serviceHealthStatus = new Gauge({
  name: 'model_service_health_status',
  help: 'Service health status (1 = healthy, 0 = unhealthy)',
  registers: [register],
});

export const databaseConnectionStatus = new Gauge({
  name: 'model_service_database_connection_status',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const serviceRegistryConnectionStatus = new Gauge({
  name: 'model_service_service_registry_connection_status',
  help: 'Service registry connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const eventBusConnectionStatus = new Gauge({
  name: 'model_service_event_bus_connection_status',
  help: 'Event bus connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

// Initialize health status
serviceHealthStatus.set(1);

/**
 * Express middleware to track HTTP metrics
 */
export function metricsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();

    // Track response
    res.on('finish', () => {
      const duration = (Date.now() - startTime) / 1000;
      const route = req.route?.path || req.path;

      httpRequestDuration
        .labels(req.method, route, res.statusCode.toString())
        .observe(duration);

      httpRequestTotal
        .labels(req.method, route, res.statusCode.toString())
        .inc();
    });

    next();
  };
}

/**
 * Get Prometheus metrics
 */
export async function getMetrics(): Promise<string> {
  return register.metrics();
}

/**
 * Get metrics content type
 */
export function getMetricsContentType(): string {
  return register.contentType;
}

// Helper functions to track specific operations

export function trackModelCreated(): void {
  modelsCreatedTotal.inc();
}

export function trackModelUpdated(): void {
  modelsUpdatedTotal.inc();
}

export function trackModelDeleted(): void {
  modelsDeletedTotal.inc();
}

export function trackModelVersionCreated(): void {
  modelVersionsCreatedTotal.inc();
}

export function trackModelMetricsRecorded(): void {
  modelMetricsRecordedTotal.inc();
}

export function trackMLFlowSync(success: boolean, duration: number): void {
  const status = success ? 'success' : 'failure';
  mlflowSyncTotal.labels(status).inc();
  mlflowSyncDuration.observe(duration);
}

export function trackEventPublished(eventType: string): void {
  eventsPublishedTotal.labels(eventType).inc();
}

export function trackEventConsumed(eventType: string): void {
  eventsConsumedTotal.labels(eventType).inc();
}

export function trackDatabaseQuery(
  operation: string,
  table: string,
  duration: number
): void {
  databaseQueriesTotal.labels(operation, table).inc();
  databaseQueryDuration.labels(operation, table).observe(duration);
}

export function setDatabaseConnectionStatus(connected: boolean): void {
  databaseConnectionStatus.set(connected ? 1 : 0);
}

export function setServiceRegistryConnectionStatus(connected: boolean): void {
  serviceRegistryConnectionStatus.set(connected ? 1 : 0);
}

export function setEventBusConnectionStatus(connected: boolean): void {
  eventBusConnectionStatus.set(connected ? 1 : 0);
}

export function setServiceHealthStatus(healthy: boolean): void {
  serviceHealthStatus.set(healthy ? 1 : 0);
}
