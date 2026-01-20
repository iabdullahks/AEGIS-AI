/**
 * Domain Event Types for Reporting Service
 * Subscribes to all events from all microservices for activity logging and metrics
 */

export interface EventMetadata {
  userId?: string;
  tenantId?: string;
  version: string;
  retryCount: number;
  spanId?: string;
  traceId?: string;
}

export interface DomainEvent<T = any> {
  id: string;
  type: string;
  source: string;
  timestamp: Date;
  correlationId: string;
  payload: T;
  metadata: EventMetadata;
}

// Auth Service Events
export interface UserRegisteredPayload {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  registeredAt: Date;
}

export interface UserLoggedInPayload {
  userId: string;
  email: string;
  loginAt: Date;
  ipAddress?: string;
}

export interface UserUpdatedPayload {
  userId: string;
  email: string;
  changes: Record<string, any>;
  updatedBy: string;
  updatedAt: Date;
}

export interface UserDeletedPayload {
  userId: string;
  email: string;
  deletedBy: string;
  deletedAt: Date;
}

export interface RoleAssignedPayload {
  userId: string;
  roleId: string;
  roleName: string;
  assignedBy: string;
  assignedAt: Date;
}

// Project Service Events
export interface ProjectCreatedPayload {
  projectId: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: Date;
}

export interface ProjectUpdatedPayload {
  projectId: string;
  name?: string;
  description?: string;
  status?: string;
  changes: Record<string, any>;
  updatedBy: string;
  updatedAt: Date;
}

export interface ProjectDeletedPayload {
  projectId: string;
  name: string;
  deletedBy: string;
  deletedAt: Date;
}

export interface AssessmentCreatedPayload {
  assessmentId: string;
  projectId: string;
  name: string;
  framework: string;
  createdBy: string;
  createdAt: Date;
}

export interface AssessmentCompletedPayload {
  assessmentId: string;
  projectId: string;
  name: string;
  framework: string;
  completedBy: string;
  completedAt: Date;
  score?: number;
}

export interface TaskCreatedPayload {
  taskId: string;
  projectId: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  createdBy: string;
  createdAt: Date;
}

export interface TaskAssignedPayload {
  taskId: string;
  projectId: string;
  title: string;
  assigneeId: string;
  assignedBy: string;
  assignedAt: Date;
  dueDate?: Date;
}

export interface TaskCompletedPayload {
  taskId: string;
  projectId: string;
  title: string;
  assigneeId?: string;
  completedBy: string;
  completedAt: Date;
}

// Risk Service Events
export interface RiskIdentifiedPayload {
  riskId: string;
  projectId?: string;
  modelId?: string;
  severity: string;
  category: string;
  description: string;
  identifiedBy: string;
  identifiedAt: Date;
}

export interface RiskAssessedPayload {
  riskId: string;
  projectId?: string;
  modelId?: string;
  severity: string;
  likelihood: string;
  riskScore: number;
  assessedBy: string;
  assessedAt: Date;
}

export interface RiskMitigatedPayload {
  riskId: string;
  mitigationId: string;
  strategy: string;
  mitigatedBy: string;
  mitigatedAt: Date;
}

export interface RiskEscalatedPayload {
  riskId: string;
  severity: string;
  escalatedTo: string;
  escalatedBy: string;
  escalatedAt: Date;
}

export interface VendorAddedPayload {
  vendorId: string;
  name: string;
  addedBy: string;
  addedAt: Date;
}

// Model Service Events
export interface ModelRegisteredPayload {
  modelId: string;
  name: string;
  type: string;
  framework: string;
  version: string;
  ownerId: string;
  projectId?: string;
  registeredAt: Date;
}

export interface ModelUpdatedPayload {
  modelId: string;
  name?: string;
  version?: string;
  changes: Record<string, any>;
  updatedBy: string;
  updatedAt: Date;
}

export interface ModelDeployedPayload {
  modelId: string;
  deploymentId: string;
  environment: string;
  deployedBy: string;
  deployedAt: Date;
}

export interface ModelRetiredPayload {
  modelId: string;
  reason: string;
  retiredBy: string;
  retiredAt: Date;
}

export interface ModelVersionCreatedPayload {
  modelId: string;
  versionId: string;
  version: string;
  changes: string;
  createdBy: string;
  createdAt: Date;
}

// Policy Service Events
export interface PolicyCreatedPayload {
  policyId: string;
  title: string;
  category: string;
  framework: string;
  createdBy: string;
  createdAt: Date;
}

export interface PolicyUpdatedPayload {
  policyId: string;
  title?: string;
  changes: Record<string, any>;
  updatedBy: string;
  updatedAt: Date;
}

export interface PolicyApprovedPayload {
  policyId: string;
  title: string;
  approvedBy: string;
  approvedAt: Date;
}

export interface PolicyPublishedPayload {
  policyId: string;
  title: string;
  publishedBy: string;
  publishedAt: Date;
}

export interface PolicyArchivedPayload {
  policyId: string;
  title: string;
  archivedBy: string;
  archivedAt: Date;
}

export interface PolicyAcknowledgedPayload {
  policyId: string;
  userId: string;
  acknowledgedAt: Date;
}

// Evaluation Service Events
export interface EvaluationStartedPayload {
  evaluationId: string;
  modelId: string;
  testSuiteId: string;
  startedBy: string;
  startedAt: Date;
}

export interface EvaluationCompletedPayload {
  evaluationId: string;
  modelId: string;
  testSuiteId: string;
  overallScore: number;
  completedAt: Date;
}

export interface EvaluationFailedPayload {
  evaluationId: string;
  modelId: string;
  testSuiteId: string;
  error: string;
  failedAt: Date;
}

export interface BenchmarkCompletedPayload {
  benchmarkId: string;
  modelId: string;
  benchmarkName: string;
  score: number;
  completedAt: Date;
}

// Notification Service Events
export interface NotificationSentPayload {
  notificationId: string;
  recipientId: string;
  type: string;
  channel: string;
  sentAt: Date;
}

export interface NotificationFailedPayload {
  notificationId: string;
  recipientId: string;
  type: string;
  channel: string;
  error: string;
  failedAt: Date;
}

export interface WebhookTriggeredPayload {
  webhookId: string;
  url: string;
  eventType: string;
  triggeredAt: Date;
}

export interface IntegrationConnectedPayload {
  integrationId: string;
  type: string;
  name: string;
  connectedBy: string;
  connectedAt: Date;
}

// Reporting Service Events
export interface ReportGeneratedPayload {
  reportId: string;
  title: string;
  type: string;
  format: string;
  generatedBy: string;
  generatedAt: Date;
}

export interface ReportDownloadedPayload {
  reportId: string;
  title: string;
  downloadedBy: string;
  downloadedAt: Date;
}

export interface DashboardViewedPayload {
  dashboardType: string;
  viewedBy: string;
  viewedAt: Date;
}

// Event type constants for all services
export const EventTypes = {
  // Auth Service Events
  USER_REGISTERED: 'user.registered',
  USER_LOGGED_IN: 'user.logged_in',
  USER_LOGGED_OUT: 'user.logged_out',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  ROLE_ASSIGNED: 'role.assigned',
  ROLE_REVOKED: 'role.revoked',

  // Project Service Events
  PROJECT_CREATED: 'project.created',
  PROJECT_UPDATED: 'project.updated',
  PROJECT_DELETED: 'project.deleted',
  ASSESSMENT_CREATED: 'assessment.created',
  ASSESSMENT_COMPLETED: 'assessment.completed',
  TASK_CREATED: 'task.created',
  TASK_ASSIGNED: 'task.assigned',
  TASK_COMPLETED: 'task.completed',

  // Risk Service Events
  RISK_IDENTIFIED: 'risk.identified',
  RISK_ASSESSED: 'risk.assessed',
  RISK_MITIGATED: 'risk.mitigated',
  RISK_ESCALATED: 'risk.escalated',
  VENDOR_ADDED: 'vendor.added',
  VENDOR_RISK_IDENTIFIED: 'vendor.risk_identified',

  // Model Service Events
  MODEL_REGISTERED: 'model.registered',
  MODEL_UPDATED: 'model.updated',
  MODEL_DEPLOYED: 'model.deployed',
  MODEL_RETIRED: 'model.retired',
  MODEL_VERSION_CREATED: 'model.version_created',
  MODEL_RISK_IDENTIFIED: 'model.risk_identified',

  // Policy Service Events
  POLICY_CREATED: 'policy.created',
  POLICY_UPDATED: 'policy.updated',
  POLICY_APPROVED: 'policy.approved',
  POLICY_PUBLISHED: 'policy.published',
  POLICY_ARCHIVED: 'policy.archived',
  POLICY_ACKNOWLEDGED: 'policy.acknowledged',

  // Evaluation Service Events
  EVALUATION_STARTED: 'evaluation.started',
  EVALUATION_COMPLETED: 'evaluation.completed',
  EVALUATION_FAILED: 'evaluation.failed',
  BENCHMARK_COMPLETED: 'benchmark.completed',

  // Notification Service Events
  NOTIFICATION_SENT: 'notification.sent',
  NOTIFICATION_FAILED: 'notification.failed',
  WEBHOOK_TRIGGERED: 'webhook.triggered',
  INTEGRATION_CONNECTED: 'integration.connected',
  INTEGRATION_DISCONNECTED: 'integration.disconnected',

  // Reporting Service Events
  REPORT_GENERATED: 'report.generated',
  REPORT_DOWNLOADED: 'report.downloaded',
  DASHBOARD_VIEWED: 'dashboard.viewed',
} as const;

export type EventType = typeof EventTypes[keyof typeof EventTypes];

// Event categories for metrics and filtering
export const EventCategories = {
  USER_MANAGEMENT: 'user_management',
  PROJECT_MANAGEMENT: 'project_management',
  RISK_MANAGEMENT: 'risk_management',
  MODEL_MANAGEMENT: 'model_management',
  POLICY_MANAGEMENT: 'policy_management',
  EVALUATION: 'evaluation',
  NOTIFICATION: 'notification',
  REPORTING: 'reporting',
} as const;

export type EventCategory = typeof EventCategories[keyof typeof EventCategories];

// Map event types to categories
export const EventCategoryMap: Record<string, EventCategory> = {
  [EventTypes.USER_REGISTERED]: EventCategories.USER_MANAGEMENT,
  [EventTypes.USER_LOGGED_IN]: EventCategories.USER_MANAGEMENT,
  [EventTypes.USER_LOGGED_OUT]: EventCategories.USER_MANAGEMENT,
  [EventTypes.USER_UPDATED]: EventCategories.USER_MANAGEMENT,
  [EventTypes.USER_DELETED]: EventCategories.USER_MANAGEMENT,
  [EventTypes.ROLE_ASSIGNED]: EventCategories.USER_MANAGEMENT,
  [EventTypes.ROLE_REVOKED]: EventCategories.USER_MANAGEMENT,

  [EventTypes.PROJECT_CREATED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.PROJECT_UPDATED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.PROJECT_DELETED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.ASSESSMENT_CREATED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.ASSESSMENT_COMPLETED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.TASK_CREATED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.TASK_ASSIGNED]: EventCategories.PROJECT_MANAGEMENT,
  [EventTypes.TASK_COMPLETED]: EventCategories.PROJECT_MANAGEMENT,

  [EventTypes.RISK_IDENTIFIED]: EventCategories.RISK_MANAGEMENT,
  [EventTypes.RISK_ASSESSED]: EventCategories.RISK_MANAGEMENT,
  [EventTypes.RISK_MITIGATED]: EventCategories.RISK_MANAGEMENT,
  [EventTypes.RISK_ESCALATED]: EventCategories.RISK_MANAGEMENT,
  [EventTypes.VENDOR_ADDED]: EventCategories.RISK_MANAGEMENT,
  [EventTypes.VENDOR_RISK_IDENTIFIED]: EventCategories.RISK_MANAGEMENT,

  [EventTypes.MODEL_REGISTERED]: EventCategories.MODEL_MANAGEMENT,
  [EventTypes.MODEL_UPDATED]: EventCategories.MODEL_MANAGEMENT,
  [EventTypes.MODEL_DEPLOYED]: EventCategories.MODEL_MANAGEMENT,
  [EventTypes.MODEL_RETIRED]: EventCategories.MODEL_MANAGEMENT,
  [EventTypes.MODEL_VERSION_CREATED]: EventCategories.MODEL_MANAGEMENT,
  [EventTypes.MODEL_RISK_IDENTIFIED]: EventCategories.MODEL_MANAGEMENT,

  [EventTypes.POLICY_CREATED]: EventCategories.POLICY_MANAGEMENT,
  [EventTypes.POLICY_UPDATED]: EventCategories.POLICY_MANAGEMENT,
  [EventTypes.POLICY_APPROVED]: EventCategories.POLICY_MANAGEMENT,
  [EventTypes.POLICY_PUBLISHED]: EventCategories.POLICY_MANAGEMENT,
  [EventTypes.POLICY_ARCHIVED]: EventCategories.POLICY_MANAGEMENT,
  [EventTypes.POLICY_ACKNOWLEDGED]: EventCategories.POLICY_MANAGEMENT,

  [EventTypes.EVALUATION_STARTED]: EventCategories.EVALUATION,
  [EventTypes.EVALUATION_COMPLETED]: EventCategories.EVALUATION,
  [EventTypes.EVALUATION_FAILED]: EventCategories.EVALUATION,
  [EventTypes.BENCHMARK_COMPLETED]: EventCategories.EVALUATION,

  [EventTypes.NOTIFICATION_SENT]: EventCategories.NOTIFICATION,
  [EventTypes.NOTIFICATION_FAILED]: EventCategories.NOTIFICATION,
  [EventTypes.WEBHOOK_TRIGGERED]: EventCategories.NOTIFICATION,
  [EventTypes.INTEGRATION_CONNECTED]: EventCategories.NOTIFICATION,
  [EventTypes.INTEGRATION_DISCONNECTED]: EventCategories.NOTIFICATION,

  [EventTypes.REPORT_GENERATED]: EventCategories.REPORTING,
  [EventTypes.REPORT_DOWNLOADED]: EventCategories.REPORTING,
  [EventTypes.DASHBOARD_VIEWED]: EventCategories.REPORTING,
};