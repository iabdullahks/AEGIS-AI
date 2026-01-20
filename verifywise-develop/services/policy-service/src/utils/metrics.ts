/**
 * Prometheus Metrics for Policy Service
 * Handles metrics collection and exposure for monitoring
 */
import { Request, Response, NextFunction } from 'express';
import { Registry, Counter, Histogram, Gauge } from 'prom-client';

// Create a custom registry
export const register = new Registry();

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: 'policy_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'policy_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Policy operation metrics
export const policiesCreatedTotal = new Counter({
  name: 'policy_service_policies_created_total',
  help: 'Total number of policies created',
  registers: [register],
});

export const policiesUpdatedTotal = new Counter({
  name: 'policy_service_policies_updated_total',
  help: 'Total number of policies updated',
  registers: [register],
});

export const policiesDeletedTotal = new Counter({
  name: 'policy_service_policies_deleted_total',
  help: 'Total number of policies deleted',
  registers: [register],
});

export const policyVersionsCreatedTotal = new Counter({
  name: 'policy_service_policy_versions_created_total',
  help: 'Total number of policy versions created',
  registers: [register],
});

export const policyApprovalsTotal = new Counter({
  name: 'policy_service_policy_approvals_total',
  help: 'Total number of policy approvals',
  registers: [register],
});

export const policyPublicationsTotal = new Counter({
  name: 'policy_service_policy_publications_total',
  help: 'Total number of policy publications',
  registers: [register],
});

export const policyAcknowledgmentsTotal = new Counter({
  name: 'policy_service_policy_acknowledgments_total',
  help: 'Total number of policy acknowledgments',
  registers: [register],
});

// Policy template metrics
export const policyTemplatesCreatedTotal = new Counter({
  name: 'policy_service_policy_templates_created_total',
  help: 'Total number of policy templates created',
  registers: [register],
});

export const policyTemplatesUsedTotal = new Counter({
  name: 'policy_service_policy_templates_used_total',
  help: 'Total number of times policy templates were used',
  labelNames: ['template_id'],
  registers: [register],
});

// Compliance framework metrics
export const complianceFrameworksCreatedTotal = new Counter({
  name: 'policy_service_compliance_frameworks_created_total',
  help: 'Total number of compliance frameworks created',
  registers: [register],
});

export const controlMappingsCreatedTotal = new Counter({
  name: 'policy_service_control_mappings_created_total',
  help: 'Total number of control mappings created',
  registers: [register],
});

// Event metrics
export const eventsPublishedTotal = new Counter({
  name: 'policy_service_events_published_total',
  help: 'Total number of events published',
  labelNames: ['event_type'],
  registers: [register],
});

export const eventsConsumedTotal = new Counter({
  name: 'policy_service_events_consumed_total',
  help: 'Total number of events consumed',
  labelNames: ['event_type'],
  registers: [register],
});

// Database metrics
export const databaseQueriesTotal = new Counter({
  name: 'policy_service_database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
  registers: [register],
});

export const databaseQueryDuration = new Histogram({
  name: 'policy_service_database_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service health metrics
export const serviceHealthStatus = new Gauge({
  name: 'policy_service_health_status',
  help: 'Service health status (1 = healthy, 0 = unhealthy)',
  registers: [register],
});

export const databaseConnectionStatus = new Gauge({
  name: 'policy_service_database_connection_status',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const serviceRegistryConnectionStatus = new Gauge({
  name: 'policy_service_service_registry_connection_status',
  help: 'Service registry connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const eventBusConnectionStatus = new Gauge({
  name: 'policy_service_event_bus_connection_status',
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

export function trackPolicyCreated(): void {
  policiesCreatedTotal.inc();
}

export function trackPolicyUpdated(): void {
  policiesUpdatedTotal.inc();
}

export function trackPolicyDeleted(): void {
  policiesDeletedTotal.inc();
}

export function trackPolicyVersionCreated(): void {
  policyVersionsCreatedTotal.inc();
}

export function trackPolicyApproval(): void {
  policyApprovalsTotal.inc();
}

export function trackPolicyPublication(): void {
  policyPublicationsTotal.inc();
}

export function trackPolicyAcknowledgment(): void {
  policyAcknowledgmentsTotal.inc();
}

export function trackPolicyTemplateCreated(): void {
  policyTemplatesCreatedTotal.inc();
}

export function trackPolicyTemplateUsed(templateId: string): void {
  policyTemplatesUsedTotal.labels(templateId).inc();
}

export function trackComplianceFrameworkCreated(): void {
  complianceFrameworksCreatedTotal.inc();
}

export function trackControlMappingCreated(): void {
  controlMappingsCreatedTotal.inc();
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
