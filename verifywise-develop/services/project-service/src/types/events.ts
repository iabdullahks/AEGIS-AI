/**
 * Domain Event Types for Project Service
 * Based on the microservices architecture design document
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

// Project Events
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

// Assessment Events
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

// Task Events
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

// Consumed Events
export interface UserDeletedPayload {
  userId: string;
  email: string;
  deletedAt: Date;
}

export interface RiskIdentifiedPayload {
  riskId: string;
  projectId?: string;
  modelId?: string;
  severity: string;
  category: string;
  description: string;
  identifiedAt: Date;
}

// Event type constants
export const EventTypes = {
  // Published events
  PROJECT_CREATED: 'project.created',
  PROJECT_UPDATED: 'project.updated',
  PROJECT_DELETED: 'project.deleted',
  ASSESSMENT_CREATED: 'assessment.created',
  ASSESSMENT_COMPLETED: 'assessment.completed',
  TASK_CREATED: 'task.created',
  TASK_ASSIGNED: 'task.assigned',
  TASK_COMPLETED: 'task.completed',
  
  // Consumed events
  USER_DELETED: 'user.deleted',
  RISK_IDENTIFIED: 'risk.identified',
} as const;

export type EventType = typeof EventTypes[keyof typeof EventTypes];