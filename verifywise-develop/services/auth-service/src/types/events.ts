/**
 * Domain Event Types for Auth Service
 * Based on the microservices architecture design document
 */

export interface EventMetadata {
  userId?: string;
  tenantId?: string;
  version: string;
  retryCount: number;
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

// User Events
export interface UserRegisteredPayload {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface UserLoggedInPayload {
  userId: string;
  email: string;
  loginTime: Date;
  ipAddress?: string;
}

export interface UserUpdatedPayload {
  userId: string;
  email: string;
  changes: Record<string, any>;
}

export interface UserDeletedPayload {
  userId: string;
  email: string;
  deletedAt: Date;
}

export interface RoleAssignedPayload {
  userId: string;
  roleId: string;
  roleName: string;
  assignedBy: string;
  assignedAt: Date;
}

export interface RoleRevokedPayload {
  userId: string;
  roleId: string;
  roleName: string;
  revokedBy: string;
  revokedAt: Date;
}

// Event type constants
export const EventTypes = {
  USER_REGISTERED: 'user.registered',
  USER_LOGGED_IN: 'user.logged_in',
  USER_LOGGED_OUT: 'user.logged_out',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  ROLE_ASSIGNED: 'role.assigned',
  ROLE_REVOKED: 'role.revoked',
} as const;

export type EventType = typeof EventTypes[keyof typeof EventTypes];
