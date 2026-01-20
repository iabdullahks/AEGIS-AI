/**
 * Event Handler Service for Reporting Service
 * Handles processing of all domain events for activity logging and metrics
 */

import { DomainEvent, EventCategoryMap } from '../types/events';
import { ActivityLogService } from './ActivityLogService';
import { MetricsService } from './MetricsService';
import { DashboardService } from './DashboardService';
import logger from '../utils/logger';

export class EventHandlerService {
  private activityLogService: ActivityLogService;
  private metricsService: MetricsService;
  private dashboardService: DashboardService;

  constructor() {
    this.activityLogService = new ActivityLogService();
    this.metricsService = new MetricsService();
    this.dashboardService = new DashboardService();
  }

  /**
   * Store event for activity logging
   */
  async storeActivityLog(event: DomainEvent): Promise<void> {
    try {
      const activityLog = {
        eventId: event.id,
        eventType: event.type,
        source: event.source,
        entityType: this.extractEntityType(event.type),
        entityId: this.extractEntityId(event),
        action: this.extractAction(event.type),
        userId: event.metadata.userId || this.extractUserId(event),
        timestamp: event.timestamp,
        correlationId: event.correlationId,
        changes: this.extractChanges(event),
        metadata: {
          spanId: event.metadata.spanId,
          traceId: event.metadata.traceId,
          version: event.metadata.version,
          category: EventCategoryMap[event.type] || 'unknown',
          payload: event.payload,
        },
      };

      await this.activityLogService.createActivityLog(activityLog);

      logger.debug(`Stored activity log for event: ${event.type}`, {
        eventId: event.id,
        entityType: activityLog.entityType,
        entityId: activityLog.entityId,
      });
    } catch (error) {
      logger.error(`Error storing activity log for event: ${event.type}`, error);
      throw error;
    }
  }

  /**
   * Update metrics based on event
   */
  async updateMetrics(event: DomainEvent): Promise<void> {
    try {
      const category = EventCategoryMap[event.type] || 'unknown';
      const entityType = this.extractEntityType(event.type);
      
      // Update event count metrics
      await this.metricsService.incrementEventCount(event.type, category);

      // Update entity-specific metrics based on event type
      switch (category) {
        case 'user_management':
          await this.updateUserMetrics(event);
          break;
        case 'project_management':
          await this.updateProjectMetrics(event);
          break;
        case 'risk_management':
          await this.updateRiskMetrics(event);
          break;
        case 'model_management':
          await this.updateModelMetrics(event);
          break;
        case 'policy_management':
          await this.updatePolicyMetrics(event);
          break;
        case 'evaluation':
          await this.updateEvaluationMetrics(event);
          break;
        case 'notification':
          await this.updateNotificationMetrics(event);
          break;
        case 'reporting':
          await this.updateReportingMetrics(event);
          break;
      }

      logger.debug(`Updated metrics for event: ${event.type}`, {
        eventId: event.id,
        category,
        entityType,
      });
    } catch (error) {
      logger.error(`Error updating metrics for event: ${event.type}`, error);
      throw error;
    }
  }

  /**
   * Invalidate cached dashboard data based on event
   */
  async invalidateDashboardCache(event: DomainEvent): Promise<void> {
    try {
      const category = EventCategoryMap[event.type] || 'unknown';
      
      // Determine which dashboard caches to invalidate based on event category
      const cachesToInvalidate: string[] = [];

      switch (category) {
        case 'user_management':
          cachesToInvalidate.push('executive-dashboard', 'user-metrics');
          break;
        case 'project_management':
          cachesToInvalidate.push('executive-dashboard', 'operational-dashboard', 'project-metrics');
          break;
        case 'risk_management':
          cachesToInvalidate.push('executive-dashboard', 'operational-dashboard', 'risk-metrics');
          break;
        case 'model_management':
          cachesToInvalidate.push('executive-dashboard', 'operational-dashboard', 'model-metrics');
          break;
        case 'policy_management':
          cachesToInvalidate.push('executive-dashboard', 'policy-metrics');
          break;
        case 'evaluation':
          cachesToInvalidate.push('operational-dashboard', 'evaluation-metrics');
          break;
        case 'notification':
          cachesToInvalidate.push('notification-metrics');
          break;
        case 'reporting':
          cachesToInvalidate.push('reporting-metrics');
          break;
      }

      // Invalidate the identified caches
      for (const cacheKey of cachesToInvalidate) {
        await this.dashboardService.invalidateCache(cacheKey);
      }

      if (cachesToInvalidate.length > 0) {
        logger.debug(`Invalidated dashboard caches for event: ${event.type}`, {
          eventId: event.id,
          caches: cachesToInvalidate,
        });
      }
    } catch (error) {
      logger.error(`Error invalidating dashboard cache for event: ${event.type}`, error);
      throw error;
    }
  }

  /**
   * Extract entity type from event type
   */
  private extractEntityType(eventType: string): string {
    const parts = eventType.split('.');
    return parts[0] || 'unknown';
  }

  /**
   * Extract action from event type
   */
  private extractAction(eventType: string): string {
    const parts = eventType.split('.');
    return parts[1] || 'unknown';
  }

  /**
   * Extract entity ID from event payload
   */
  private extractEntityId(event: DomainEvent): string | null {
    const payload = event.payload;
    
    // Try common ID field patterns
    const idFields = [
      'userId', 'projectId', 'riskId', 'modelId', 'policyId', 
      'evaluationId', 'notificationId', 'reportId', 'assessmentId', 
      'taskId', 'vendorId', 'webhookId', 'integrationId'
    ];

    for (const field of idFields) {
      if (payload && payload[field]) {
        return payload[field];
      }
    }

    return null;
  }

  /**
   * Extract user ID from event payload or metadata
   */
  private extractUserId(event: DomainEvent): string | null {
    // First check metadata
    if (event.metadata.userId) {
      return event.metadata.userId;
    }

    // Then check payload for various user ID fields
    const payload = event.payload;
    const userIdFields = [
      'userId', 'ownerId', 'createdBy', 'updatedBy', 'deletedBy',
      'assignedBy', 'assigneeId', 'approvedBy', 'publishedBy',
      'archivedBy', 'generatedBy', 'downloadedBy', 'viewedBy'
    ];

    for (const field of userIdFields) {
      if (payload && payload[field]) {
        return payload[field];
      }
    }

    return null;
  }

  /**
   * Extract changes from event payload
   */
  private extractChanges(event: DomainEvent): Record<string, any> | null {
    const payload = event.payload;
    
    if (payload && payload.changes) {
      return payload.changes;
    }

    // For create/delete events, the entire payload represents the change
    if (event.type.includes('.created') || event.type.includes('.deleted')) {
      return payload;
    }

    return null;
  }

  /**
   * Update user management metrics
   */
  private async updateUserMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'user.registered':
        await this.metricsService.incrementCounter('users_total');
        await this.metricsService.incrementCounter('users_registered_today');
        break;
      case 'user.logged_in':
        await this.metricsService.incrementCounter('user_logins_total');
        await this.metricsService.incrementCounter('user_logins_today');
        break;
      case 'user.deleted':
        await this.metricsService.decrementCounter('users_total');
        break;
    }
  }

  /**
   * Update project management metrics
   */
  private async updateProjectMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'project.created':
        await this.metricsService.incrementCounter('projects_total');
        await this.metricsService.incrementCounter('projects_created_today');
        break;
      case 'project.deleted':
        await this.metricsService.decrementCounter('projects_total');
        break;
      case 'assessment.completed':
        await this.metricsService.incrementCounter('assessments_completed_total');
        await this.metricsService.incrementCounter('assessments_completed_today');
        break;
      case 'task.created':
        await this.metricsService.incrementCounter('tasks_total');
        break;
      case 'task.completed':
        await this.metricsService.incrementCounter('tasks_completed_total');
        await this.metricsService.incrementCounter('tasks_completed_today');
        break;
    }
  }

  /**
   * Update risk management metrics
   */
  private async updateRiskMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'risk.identified':
        await this.metricsService.incrementCounter('risks_total');
        await this.metricsService.incrementCounter('risks_identified_today');
        
        // Update severity-based metrics
        const severity = event.payload?.severity;
        if (severity) {
          await this.metricsService.incrementCounter(`risks_${severity.toLowerCase()}_total`);
        }
        break;
      case 'risk.mitigated':
        await this.metricsService.incrementCounter('risks_mitigated_total');
        await this.metricsService.incrementCounter('risks_mitigated_today');
        break;
      case 'risk.escalated':
        await this.metricsService.incrementCounter('risks_escalated_total');
        await this.metricsService.incrementCounter('risks_escalated_today');
        break;
    }
  }

  /**
   * Update model management metrics
   */
  private async updateModelMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'model.registered':
        await this.metricsService.incrementCounter('models_total');
        await this.metricsService.incrementCounter('models_registered_today');
        break;
      case 'model.deployed':
        await this.metricsService.incrementCounter('models_deployed_total');
        await this.metricsService.incrementCounter('models_deployed_today');
        break;
      case 'model.retired':
        await this.metricsService.incrementCounter('models_retired_total');
        break;
    }
  }

  /**
   * Update policy management metrics
   */
  private async updatePolicyMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'policy.created':
        await this.metricsService.incrementCounter('policies_total');
        await this.metricsService.incrementCounter('policies_created_today');
        break;
      case 'policy.published':
        await this.metricsService.incrementCounter('policies_published_total');
        await this.metricsService.incrementCounter('policies_published_today');
        break;
      case 'policy.acknowledged':
        await this.metricsService.incrementCounter('policy_acknowledgments_total');
        await this.metricsService.incrementCounter('policy_acknowledgments_today');
        break;
    }
  }

  /**
   * Update evaluation metrics
   */
  private async updateEvaluationMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'evaluation.started':
        await this.metricsService.incrementCounter('evaluations_started_total');
        await this.metricsService.incrementCounter('evaluations_started_today');
        break;
      case 'evaluation.completed':
        await this.metricsService.incrementCounter('evaluations_completed_total');
        await this.metricsService.incrementCounter('evaluations_completed_today');
        break;
      case 'evaluation.failed':
        await this.metricsService.incrementCounter('evaluations_failed_total');
        await this.metricsService.incrementCounter('evaluations_failed_today');
        break;
    }
  }

  /**
   * Update notification metrics
   */
  private async updateNotificationMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'notification.sent':
        await this.metricsService.incrementCounter('notifications_sent_total');
        await this.metricsService.incrementCounter('notifications_sent_today');
        
        // Update channel-based metrics
        const channel = event.payload?.channel;
        if (channel) {
          await this.metricsService.incrementCounter(`notifications_${channel}_total`);
        }
        break;
      case 'notification.failed':
        await this.metricsService.incrementCounter('notifications_failed_total');
        await this.metricsService.incrementCounter('notifications_failed_today');
        break;
    }
  }

  /**
   * Update reporting metrics
   */
  private async updateReportingMetrics(event: DomainEvent): Promise<void> {
    switch (event.type) {
      case 'report.generated':
        await this.metricsService.incrementCounter('reports_generated_total');
        await this.metricsService.incrementCounter('reports_generated_today');
        
        // Update format-based metrics
        const format = event.payload?.format;
        if (format) {
          await this.metricsService.incrementCounter(`reports_${format.toLowerCase()}_total`);
        }
        break;
      case 'report.downloaded':
        await this.metricsService.incrementCounter('reports_downloaded_total');
        await this.metricsService.incrementCounter('reports_downloaded_today');
        break;
      case 'dashboard.viewed':
        await this.metricsService.incrementCounter('dashboard_views_total');
        await this.metricsService.incrementCounter('dashboard_views_today');
        break;
    }
  }
}