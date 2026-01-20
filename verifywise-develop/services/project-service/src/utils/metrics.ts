/**
 * Prometheus Metrics for Project Service
 * Handles metrics collection and exposure for monitoring
 */
import { Request, Response, NextFunction } from 'express';
import { Registry, Counter, Histogram, Gauge } from 'prom-client';

// Create a custom registry
export const register = new Registry();

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: 'project_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'project_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Project operation metrics
export const projectsCreatedTotal = new Counter({
  name: 'project_service_projects_created_total',
  help: 'Total number of projects created',
  registers: [register],
});

export const projectsUpdatedTotal = new Counter({
  name: 'project_service_projects_updated_total',
  help: 'Total number of projects updated',
  registers: [register],
});

export const projectsDeletedTotal = new Counter({
  name: 'project_service_projects_deleted_total',
  help: 'Total number of projects deleted',
  registers: [register],
});

// Assessment operation metrics
export const assessmentsCreatedTotal = new Counter({
  name: 'project_service_assessments_created_total',
  help: 'Total number of assessments created',
  registers: [register],
});

export const assessmentsCompletedTotal = new Counter({
  name: 'project_service_assessments_completed_total',
  help: 'Total number of assessments completed',
  registers: [register],
});

export const assessmentsUpdatedTotal = new Counter({
  name: 'project_service_assessments_updated_total',
  help: 'Total number of assessments updated',
  registers: [register],
});

// Task operation metrics
export const tasksCreatedTotal = new Counter({
  name: 'project_service_tasks_created_total',
  help: 'Total number of tasks created',
  registers: [register],
});

export const tasksAssignedTotal = new Counter({
  name: 'project_service_tasks_assigned_total',
  help: 'Total number of tasks assigned',
  registers: [register],
});

export const tasksCompletedTotal = new Counter({
  name: 'project_service_tasks_completed_total',
  help: 'Total number of tasks completed',
  registers: [register],
});

// Milestone operation metrics
export const milestonesCreatedTotal = new Counter({
  name: 'project_service_milestones_created_total',
  help: 'Total number of milestones created',
  registers: [register],
});

export const milestonesCompletedTotal = new Counter({
  name: 'project_service_milestones_completed_total',
  help: 'Total number of milestones completed',
  registers: [register],
});

// Compliance record metrics
export const complianceRecordsCreatedTotal = new Counter({
  name: 'project_service_compliance_records_created_total',
  help: 'Total number of compliance records created',
  registers: [register],
});

// Event metrics
export const eventsPublishedTotal = new Counter({
  name: 'project_service_events_published_total',
  help: 'Total number of events published',
  labelNames: ['event_type'],
  registers: [register],
});

export const eventsConsumedTotal = new Counter({
  name: 'project_service_events_consumed_total',
  help: 'Total number of events consumed',
  labelNames: ['event_type'],
  registers: [register],
});

// Database metrics
export const databaseQueriesTotal = new Counter({
  name: 'project_service_database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
  registers: [register],
});

export const databaseQueryDuration = new Histogram({
  name: 'project_service_database_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

// Service health metrics
export const serviceHealthStatus = new Gauge({
  name: 'project_service_health_status',
  help: 'Service health status (1 = healthy, 0 = unhealthy)',
  registers: [register],
});

export const databaseConnectionStatus = new Gauge({
  name: 'project_service_database_connection_status',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const serviceRegistryConnectionStatus = new Gauge({
  name: 'project_service_service_registry_connection_status',
  help: 'Service registry connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const eventBusConnectionStatus = new Gauge({
  name: 'project_service_event_bus_connection_status',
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

export function trackProjectCreated(): void {
  projectsCreatedTotal.inc();
}

export function trackProjectUpdated(): void {
  projectsUpdatedTotal.inc();
}

export function trackProjectDeleted(): void {
  projectsDeletedTotal.inc();
}

export function trackAssessmentCreated(): void {
  assessmentsCreatedTotal.inc();
}

export function trackAssessmentCompleted(): void {
  assessmentsCompletedTotal.inc();
}

export function trackAssessmentUpdated(): void {
  assessmentsUpdatedTotal.inc();
}

export function trackTaskCreated(): void {
  tasksCreatedTotal.inc();
}

export function trackTaskAssigned(): void {
  tasksAssignedTotal.inc();
}

export function trackTaskCompleted(): void {
  tasksCompletedTotal.inc();
}

export function trackMilestoneCreated(): void {
  milestonesCreatedTotal.inc();
}

export function trackMilestoneCompleted(): void {
  milestonesCompletedTotal.inc();
}

export function trackComplianceRecordCreated(): void {
  complianceRecordsCreatedTotal.inc();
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