/**
 * Prometheus Metrics for Risk Service
 * Handles metrics collection and exposure for monitoring
 */
import { Request, Response, NextFunction } from 'express';
import { Registry, Counter, Histogram, Gauge } from 'prom-client';

// Create a custom registry
export const register = new Registry();

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: 'risk_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'risk_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Risk operation metrics
export const risksCreatedTotal = new Counter({
  name: 'risk_service_risks_created_total',
  help: 'Total number of risks created',
  registers: [register],
});

export const risksUpdatedTotal = new Counter({
  name: 'risk_service_risks_updated_total',
  help: 'Total number of risks updated',
  registers: [register],
});

export const risksDeletedTotal = new Counter({
  name: 'risk_service_risks_deleted_total',
  help: 'Total number of risks deleted',
  registers: [register],
});

export const riskAssessmentsCreatedTotal = new Counter({
  name: 'risk_service_risk_assessments_created_total',
  help: 'Total number of risk assessments created',
  registers: [register],
});

export const riskMitigationsCreatedTotal = new Counter({
  name: 'risk_service_risk_mitigations_created_total',
  help: 'Total number of risk mitigations created',
  registers: [register],
});

// Vendor operation metrics
export const vendorsCreatedTotal = new Counter({
  name: 'risk_service_vendors_created_total',
  help: 'Total number of vendors created',
  registers: [register],
});

export const vendorsUpdatedTotal = new Counter({
  name: 'risk_service_vendors_updated_total',
  help: 'Total number of vendors updated',
  registers: [register],
});

export const vendorsDeletedTotal = new Counter({
  name: 'risk_service_vendors_deleted_total',
  help: 'Total number of vendors deleted',
  registers: [register],
});

export const vendorRisksCreatedTotal = new Counter({
  name: 'risk_service_vendor_risks_created_total',
  help: 'Total number of vendor risks created',
  registers: [register],
});

// External risk repository metrics
export const externalRiskSyncTotal = new Counter({
  name: 'risk_service_external_risk_sync_total',
  help: 'Total number of external risk sync operations',
  labelNames: ['repository', 'status'],
  registers: [register],
});

export const externalRiskSyncDuration = new Histogram({
  name: 'risk_service_external_risk_sync_duration_seconds',
  help: 'Duration of external risk sync operations',
  labelNames: ['repository'],
  buckets: [1, 5, 10, 30, 60],
  registers: [register],
});

// Event metrics
export const eventsPublishedTotal = new Counter({
  name: 'risk_service_events_published_total',
  help: 'Total number of events published',
  labelNames: ['event_type'],
  registers: [register],
});

export const eventsConsumedTotal = new Counter({
  name: 'risk_service_events_consumed_total',
  help: 'Total number of events consumed',
  labelNames: ['event_type'],
  registers: [register],
});

// Database metrics
export const databaseQueriesTotal = new Counter({
  name: 'risk_service_database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
  registers: [register],
});

export const databaseQueryDuration = new Histogram({
  name: 'risk_service_database_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service health metrics
export const serviceHealthStatus = new Gauge({
  name: 'risk_service_health_status',
  help: 'Service health status (1 = healthy, 0 = unhealthy)',
  registers: [register],
});

export const databaseConnectionStatus = new Gauge({
  name: 'risk_service_database_connection_status',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const serviceRegistryConnectionStatus = new Gauge({
  name: 'risk_service_service_registry_connection_status',
  help: 'Service registry connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const eventBusConnectionStatus = new Gauge({
  name: 'risk_service_event_bus_connection_status',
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

export function trackRiskCreated(): void {
  risksCreatedTotal.inc();
}

export function trackRiskUpdated(): void {
  risksUpdatedTotal.inc();
}

export function trackRiskDeleted(): void {
  risksDeletedTotal.inc();
}

export function trackRiskAssessmentCreated(): void {
  riskAssessmentsCreatedTotal.inc();
}

export function trackRiskMitigationCreated(): void {
  riskMitigationsCreatedTotal.inc();
}

export function trackVendorCreated(): void {
  vendorsCreatedTotal.inc();
}

export function trackVendorUpdated(): void {
  vendorsUpdatedTotal.inc();
}

export function trackVendorDeleted(): void {
  vendorsDeletedTotal.inc();
}

export function trackVendorRiskCreated(): void {
  vendorRisksCreatedTotal.inc();
}

export function trackExternalRiskSync(
  repository: string,
  success: boolean,
  duration: number
): void {
  const status = success ? 'success' : 'failure';
  externalRiskSyncTotal.labels(repository, status).inc();
  externalRiskSyncDuration.labels(repository).observe(duration);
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
