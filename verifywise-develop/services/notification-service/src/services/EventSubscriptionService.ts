import { subscribeToEvent } from '../utils/eventBus';
import { automationRulesEngine, AutomationContext } from './AutomationRulesEngine';
import { AutomationRuleRepository } from '../repositories/AutomationRuleRepository';
import { TriggerType } from '../models/AutomationRule';
import { logger } from '../utils/logger';

/**
 * Event Subscription Service
 * Manages event subscriptions and triggers automation rules based on events
 */
export class EventSubscriptionService {
  private automationRuleRepository: AutomationRuleRepository;

  constructor() {
    this.automationRuleRepository = new AutomationRuleRepository();
  }

  /**
   * Initialize all event subscriptions
   */
  async initializeSubscriptions(): Promise<void> {
    logger.info('Initializing event subscriptions...');

    // Subscribe to all required events
    await this.subscribeToUserEvents();
    await this.subscribeToProjectEvents();
    await this.subscribeToTaskEvents();
    await this.subscribeToRiskEvents();
    await this.subscribeToAssessmentEvents();
    await this.subscribeToPolicyEvents();
    await this.subscribeToEvaluationEvents();

    logger.info('Event subscriptions initialized successfully');
  }

  /**
   * Subscribe to user-related events
   */
  private async subscribeToUserEvents(): Promise<void> {
    await subscribeToEvent('user.registered', async (event) => {
      await this.handleEvent('user.registered', event);
    });

    logger.info('Subscribed to user.registered event');
  }

  /**
   * Subscribe to project-related events
   */
  private async subscribeToProjectEvents(): Promise<void> {
    await subscribeToEvent('project.created', async (event) => {
      await this.handleEvent('project.created', event);
    });

    logger.info('Subscribed to project.created event');
  }

  /**
   * Subscribe to task-related events
   */
  private async subscribeToTaskEvents(): Promise<void> {
    await subscribeToEvent('task.assigned', async (event) => {
      await this.handleEvent('task.assigned', event);
    });

    logger.info('Subscribed to task.assigned event');
  }

  /**
   * Subscribe to risk-related events
   */
  private async subscribeToRiskEvents(): Promise<void> {
    await subscribeToEvent('risk.escalated', async (event) => {
      await this.handleEvent('risk.escalated', event);
    });

    logger.info('Subscribed to risk.escalated event');
  }

  /**
   * Subscribe to assessment-related events
   */
  private async subscribeToAssessmentEvents(): Promise<void> {
    await subscribeToEvent('assessment.completed', async (event) => {
      await this.handleEvent('assessment.completed', event);
    });

    logger.info('Subscribed to assessment.completed event');
  }

  /**
   * Subscribe to policy-related events
   */
  private async subscribeToPolicyEvents(): Promise<void> {
    await subscribeToEvent('policy.published', async (event) => {
      await this.handleEvent('policy.published', event);
    });

    logger.info('Subscribed to policy.published event');
  }

  /**
   * Subscribe to evaluation-related events
   */
  private async subscribeToEvaluationEvents(): Promise<void> {
    await subscribeToEvent('evaluation.completed', async (event) => {
      await this.handleEvent('evaluation.completed', event);
    });

    logger.info('Subscribed to evaluation.completed event');
  }

  /**
   * Handle incoming event and trigger matching automation rules
   */
  private async handleEvent(eventType: string, event: any): Promise<void> {
    try {
      logger.info(`Processing event: ${eventType}`, {
        eventId: event.id,
        source: event.source,
      });

      // Build automation context from event
      const context: AutomationContext = {
        event: {
          type: event.type,
          payload: event.payload,
          source: event.source,
          timestamp: new Date(event.timestamp),
        },
      };

      // Find all active automation rules with event triggers
      const rules = await this.automationRuleRepository.findByTriggerType(
        TriggerType.EVENT
      );

      // Filter rules that should be triggered by this event
      const matchingRules = rules.filter((rule) =>
        automationRulesEngine.shouldTriggerRule(rule, context)
      );

      logger.info(`Found ${matchingRules.length} matching automation rules for event ${eventType}`);

      // Execute each matching rule
      for (const rule of matchingRules) {
        try {
          const result = await automationRulesEngine.executeRule(rule, context);

          if (result.success) {
            logger.info(`Successfully executed automation rule: ${rule.name}`, {
              ruleId: rule.id,
              actionsExecuted: result.actionsExecuted,
              executionTime: result.executionTime,
            });
          } else {
            logger.warn(`Automation rule execution failed: ${rule.name}`, {
              ruleId: rule.id,
              error: result.error,
              conditionsMet: result.conditionsMet,
            });
          }
        } catch (error) {
          logger.error(`Error executing automation rule ${rule.id}:`, error);
        }
      }

      // Also handle default notifications for specific events
      await this.handleDefaultNotifications(eventType, event);
    } catch (error) {
      logger.error(`Error handling event ${eventType}:`, error);
    }
  }

  /**
   * Handle default notifications for specific events
   * These are built-in notifications that don't require automation rules
   */
  private async handleDefaultNotifications(
    eventType: string,
    event: any
  ): Promise<void> {
    // This method can be extended to handle default notifications
    // For example, always send a welcome email when a user registers
    // or always notify project members when a project is created

    switch (eventType) {
      case 'user.registered':
        logger.info('Default notification: User registered', {
          userId: event.payload.userId,
        });
        // TODO: Send welcome email
        break;

      case 'project.created':
        logger.info('Default notification: Project created', {
          projectId: event.payload.projectId,
        });
        // TODO: Notify team members
        break;

      case 'task.assigned':
        logger.info('Default notification: Task assigned', {
          taskId: event.payload.taskId,
          assigneeId: event.payload.assigneeId,
        });
        // TODO: Notify assignee
        break;

      case 'risk.escalated':
        logger.info('Default notification: Risk escalated', {
          riskId: event.payload.riskId,
        });
        // TODO: Alert stakeholders
        break;

      case 'assessment.completed':
        logger.info('Default notification: Assessment completed', {
          assessmentId: event.payload.assessmentId,
        });
        // TODO: Notify project owner
        break;

      case 'policy.published':
        logger.info('Default notification: Policy published', {
          policyId: event.payload.policyId,
        });
        // TODO: Notify all users
        break;

      case 'evaluation.completed':
        logger.info('Default notification: Evaluation completed', {
          evaluationId: event.payload.evaluationId,
        });
        // TODO: Notify model owner
        break;

      default:
        // No default notification for this event type
        break;
    }
  }
}

// Export singleton instance
export const eventSubscriptionService = new EventSubscriptionService();
