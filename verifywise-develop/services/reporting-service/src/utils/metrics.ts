/**
 * Prometheus Metrics for Reporting Service
 * Handles metrics collection and exposure for monitoring
 */
import { Request, Response, NextFunction } from 'express';
import { Registry, Counter, Histogram, Gauge } from 'prom-client';

// Create a custom registry
export const register = new Registry();

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: 'reporting_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'reporting_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Dashboard operation metrics
export const dashboardViewsTotal = new Counter({
  name: 'reporting_service_dashboard_views_total',
  help: 'Total number of dashboard views',
  labelNames: ['dashboard_type'],
  registers: [register],
});

export const dashboardDataAggregationDuration = new Histogram({
  name: 'reporting_service_dashboard_aggregation_duration_seconds',
  help: 'Duration of dashboard data aggregation',
  labelNames: ['dashboard_type'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

// Report operation metrics
export const reportsGeneratedTotal = new Counter({
  name: 'reporting_service_reports_generated_total',
  help: 'Total number of reports generated',
  labelNames: ['report_type', 'format'],
  registers: [register],
});

export const reportGenerationDuration = new Histogram({
  name: 'reporting_service_report_generation_duration_seconds',
  help: 'Duration of report generation',
  labelNames: ['report_type', 'format'],
  buckets: [1, 5, 10, 30, 60, 120],
  registers: [register],
});

export const reportsDownloadedTotal = new Counter({
  name: 'reporting_service_reports_downloaded_total',
  help: 'Total number of reports downloaded',
  labelNames: ['report_type', 'format'],
  registers: [register],
});

// Activity log metrics
export const activityLogsCreatedTotal = new Counter({
  name: 'reporting_service_activity_logs_created_total',
  help: 'Total number of activity logs created',
  labelNames: ['entity_type', 'action'],
  registers: [register],
});

export const activityLogsQueriedTotal = new Counter({
  name: 'reporting_service_activity_logs_queried_total',
  help: 'Total number of activity log queries',
  labelNames: ['entity_type'],
  registers: [register],
});

// Metrics calculation metrics
export const metricsCalculatedTotal = new Counter({
  name: 'reporting_service_metrics_calculated_total',
  help: 'Total number of metrics calculated',
  labelNames: ['metric_type'],
  registers: [register],
});

export const metricsCalculationDuration = new Histogram({
  name: 'reporting_service_metrics_calculation_duration_seconds',
  help: 'Duration of metrics calculation',
  labelNames: ['metric_type'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

// Event metrics
export const eventsConsumedTotal = new Counter({
  name: 'reporting_service_events_consumed_total',
  help: 'Total number of events consumed',
  labelNames: ['event_type'],
  registers: [register],
});

export const eventProcessingDuration = new Histogram({
  name: 'reporting_service_event_processing_duration_seconds',
  help: 'Duration of event processing',
  labelNames: ['event_type'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service-to-service communication metrics
export const serviceCallsTotal = new Counter({
  name: 'reporting_service_service_calls_total',
  help: 'Total number of service-to-service calls',
  labelNames: ['target_service', 'endpoint', 'status'],
  registers: [register],
});

export const serviceCallDuration = new Histogram({
  name: 'reporting_service_service_call_duration_seconds',
  help: 'Duration of service-to-service calls',
  labelNames: ['target_service', 'endpoint'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

// Circuit breaker metrics
export const circuitBreakerStateChanges = new Counter({
  name: 'reporting_service_circuit_breaker_state_changes_total',
  help: 'Total number of circuit breaker state changes',
  labelNames: ['service', 'from_state', 'to_state'],
  registers: [register],
});

export const circuitBreakerCurrentState = new Gauge({
  name: 'reporting_service_circuit_breaker_state',
  help: 'Current circuit breaker state (0=closed, 1=open, 2=half-open)',
  labelNames: ['service'],
  registers: [register],
});

// Database metrics
export const databaseQueriesTotal = new Counter({
  name: 'reporting_service_database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
  registers: [register],
});

export const databaseQueryDuration = new Histogram({
  name: 'reporting_service_database_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service health metrics
export const serviceHealthStatus = new Gauge({
  name: 'reporting_service_health_status',
  help: 'Service health status (1 = healthy, 0 = unhealthy)',
  registers: [register],
});

export const databaseConnectionStatus = new Gauge({
  name: 'reporting_service_database_connection_status',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const serviceRegistryConnectionStatus = new Gauge({
  name: 'reporting_service_service_registry_connection_status',
  help: 'Service registry connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const eventBusConnectionStatus = new Gauge({
  name: 'reporting_service_event_bus_connection_status',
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

export function trackDashboardView(dashboardType: string): void {
  dashboardViewsTotal.labels(dashboardType).inc();
}

export function trackDashboardAggregation(dashboardType: string, duration: number): void {
  dashboardDataAggregationDuration.labels(dashboardType).observe(duration);
}

export function trackReportGenerated(reportType: string, format: string): void {
  reportsGeneratedTotal.labels(reportType, format).inc();
}

export function trackReportGeneration(reportType: string, format: string, duration: number): void {
  reportGenerationDuration.labels(reportType, format).observe(duration);
}

export function trackReportDownloaded(reportType: string, format: string): void {
  reportsDownloadedTotal.labels(reportType, format).inc();
}

export function trackActivityLogCreated(entityType: string, action: string): void {
  activityLogsCreatedTotal.labels(entityType, action).inc();
}

export function trackActivityLogQueried(entityType: string): void {
  activityLogsQueriedTotal.labels(entityType).inc();
}

export function trackMetricsCalculated(metricType: string): void {
  metricsCalculatedTotal.labels(metricType).inc();
}

export function trackMetricsCalculation(metricType: string, duration: number): void {
  metricsCalculationDuration.labels(metricType).observe(duration);
}

export function trackEventConsumed(eventType: string): void {
  eventsConsumedTotal.labels(eventType).inc();
}

export function trackEventProcessing(eventType: string, duration: number): void {
  eventProcessingDuration.labels(eventType).observe(duration);
}

export function trackServiceCall(
  targetService: string,
  endpoint: string,
  status: string,
  duration: number
): void {
  serviceCallsTotal.labels(targetService, endpoint, status).inc();
  serviceCallDuration.labels(targetService, endpoint).observe(duration);
}

export function trackCircuitBreakerStateChange(
  service: string,
  fromState: string,
  toState: string
): void {
  circuitBreakerStateChanges.labels(service, fromState, toState).inc();
}

export function setCircuitBreakerState(service: string, state: number): void {
  circuitBreakerCurrentState.labels(service).set(state);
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