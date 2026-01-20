import {
  AutomationRule,
  Condition,
  ConditionOperator,
  Action,
  ActionType,
  TriggerType,
  AutomationRuleStatus,
} from '../models/AutomationRule';
import { emailService } from './EmailService';
import { slackService } from './SlackService';
import { webhookService } from './WebhookService';
import { logger } from '../utils/logger';

/**
 * Context data passed to the automation engine for evaluation
 */
export interface AutomationContext {
  event?: {
    type: string;
    payload: Record<string, any>;
    source: string;
    timestamp: Date;
  };
  webhook?: {
    payload: Record<string, any>;
    headers: Record<string, string>;
  };
  schedule?: {
    executionTime: Date;
  };
  metadata?: Record<string, any>;
}

/**
 * Result of rule execution
 */
export interface RuleExecutionResult {
  ruleId: string;
  ruleName: string;
  success: boolean;
  conditionsMet: boolean;
  actionsExecuted: number;
  actionsFailed: number;
  error?: string;
  executionTime: number;
  details?: Record<string, any>;
}

/**
 * Automation Rules Engine
 * Evaluates conditions and executes actions for automation rules
 */
export class AutomationRulesEngine {
  /**
   * Parse and validate an automation rule
   */
  parseRule(rule: AutomationRule): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Validate trigger configuration
    if (!rule.triggerType) {
      errors.push('Trigger type is required');
    }

    if (!rule.triggerConfig || Object.keys(rule.triggerConfig).length === 0) {
      errors.push('Trigger configuration is required');
    } else {
      // Validate trigger-specific configuration
      switch (rule.triggerType) {
        case TriggerType.EVENT:
          if (!rule.triggerConfig.eventType) {
            errors.push('Event type is required for event triggers');
          }
          break;
        case TriggerType.SCHEDULE:
          if (!rule.triggerConfig.cron && !rule.triggerConfig.interval) {
            errors.push('Cron expression or interval is required for schedule triggers');
          }
          break;
        case TriggerType.WEBHOOK:
          if (!rule.triggerConfig.webhookId) {
            errors.push('Webhook ID is required for webhook triggers');
          }
          break;
      }
    }

    // Validate conditions
    if (!Array.isArray(rule.conditions)) {
      errors.push('Conditions must be an array');
    } else {
      rule.conditions.forEach((condition, index) => {
        if (!condition.field) {
          errors.push(`Condition ${index}: field is required`);
        }
        if (!condition.operator) {
          errors.push(`Condition ${index}: operator is required`);
        }
        if (condition.value === undefined && 
            condition.operator !== ConditionOperator.EXISTS && 
            condition.operator !== ConditionOperator.NOT_EXISTS) {
          errors.push(`Condition ${index}: value is required for operator ${condition.operator}`);
        }
      });
    }

    // Validate actions
    if (!Array.isArray(rule.actions) || rule.actions.length === 0) {
      errors.push('At least one action is required');
    } else {
      rule.actions.forEach((action, index) => {
        if (!action.type) {
          errors.push(`Action ${index}: type is required`);
        }
        if (!action.config || Object.keys(action.config).length === 0) {
          errors.push(`Action ${index}: configuration is required`);
        } else {
          // Validate action-specific configuration
          switch (action.type) {
            case ActionType.SEND_EMAIL:
              if (!action.config.to) {
                errors.push(`Action ${index}: 'to' is required for email actions`);
              }
              if (!action.config.subject) {
                errors.push(`Action ${index}: 'subject' is required for email actions`);
              }
              if (!action.config.body && !action.config.template) {
                errors.push(`Action ${index}: 'body' or 'template' is required for email actions`);
              }
              break;
            case ActionType.SEND_SLACK:
              if (!action.config.channel && !action.config.userId) {
                errors.push(`Action ${index}: 'channel' or 'userId' is required for Slack actions`);
              }
              if (!action.config.message && !action.config.template) {
                errors.push(`Action ${index}: 'message' or 'template' is required for Slack actions`);
              }
              break;
            case ActionType.TRIGGER_WEBHOOK:
              if (!action.config.webhookId && !action.config.url) {
                errors.push(`Action ${index}: 'webhookId' or 'url' is required for webhook actions`);
              }
              break;
            case ActionType.CREATE_NOTIFICATION:
              if (!action.config.recipientId) {
                errors.push(`Action ${index}: 'recipientId' is required for notification actions`);
              }
              if (!action.config.message) {
                errors.push(`Action ${index}: 'message' is required for notification actions`);
              }
              break;
          }
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Evaluate conditions against context data
   */
  evaluateConditions(
    conditions: Condition[],
    context: AutomationContext
  ): boolean {
    if (!conditions || conditions.length === 0) {
      return true; // No conditions means always execute
    }

    // Build the data object from context
    const data = this.buildDataObject(context);

    // Evaluate each condition
    let result = true;
    let currentLogicalOperator: 'AND' | 'OR' = 'AND';

    for (const condition of conditions) {
      const conditionResult = this.evaluateCondition(condition, data);

      // Apply logical operator
      if (currentLogicalOperator === 'AND') {
        result = result && conditionResult;
      } else {
        result = result || conditionResult;
      }

      // Update logical operator for next condition
      currentLogicalOperator = condition.logicalOperator || 'AND';

      // Short-circuit evaluation for AND
      if (!result && currentLogicalOperator === 'AND') {
        return false;
      }
    }

    return result;
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(
    condition: Condition,
    data: Record<string, any>
  ): boolean {
    const fieldValue = this.getNestedValue(data, condition.field);

    switch (condition.operator) {
      case ConditionOperator.EQUALS:
        return fieldValue === condition.value;

      case ConditionOperator.NOT_EQUALS:
        return fieldValue !== condition.value;

      case ConditionOperator.CONTAINS:
        if (typeof fieldValue === 'string') {
          return fieldValue.includes(condition.value);
        }
        if (Array.isArray(fieldValue)) {
          return fieldValue.includes(condition.value);
        }
        return false;

      case ConditionOperator.NOT_CONTAINS:
        if (typeof fieldValue === 'string') {
          return !fieldValue.includes(condition.value);
        }
        if (Array.isArray(fieldValue)) {
          return !fieldValue.includes(condition.value);
        }
        return true;

      case ConditionOperator.GREATER_THAN:
        return Number(fieldValue) > Number(condition.value);

      case ConditionOperator.LESS_THAN:
        return Number(fieldValue) < Number(condition.value);

      case ConditionOperator.IN:
        if (!Array.isArray(condition.value)) {
          return false;
        }
        return condition.value.includes(fieldValue);

      case ConditionOperator.NOT_IN:
        if (!Array.isArray(condition.value)) {
          return true;
        }
        return !condition.value.includes(fieldValue);

      case ConditionOperator.EXISTS:
        return fieldValue !== undefined && fieldValue !== null;

      case ConditionOperator.NOT_EXISTS:
        return fieldValue === undefined || fieldValue === null;

      default:
        logger.warn(`Unknown condition operator: ${condition.operator}`);
        return false;
    }
  }

  /**
   * Execute actions for a rule
   */
  async executeActions(
    actions: Action[],
    context: AutomationContext
  ): Promise<{
    executed: number;
    failed: number;
    results: Array<{ action: ActionType; success: boolean; error?: string }>;
  }> {
    const results: Array<{ action: ActionType; success: boolean; error?: string }> = [];
    let executed = 0;
    let failed = 0;

    for (const action of actions) {
      try {
        await this.executeAction(action, context);
        results.push({ action: action.type, success: true });
        executed++;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.error(`Failed to execute action ${action.type}:`, error);
        results.push({ action: action.type, success: false, error: errorMessage });
        failed++;
      }
    }

    return { executed, failed, results };
  }

  /**
   * Execute a single action
   */
  private async executeAction(
    action: Action,
    context: AutomationContext
  ): Promise<void> {
    // Interpolate variables in action config
    const config = this.interpolateVariables(action.config, context);

    switch (action.type) {
      case ActionType.SEND_EMAIL:
        await this.executeSendEmail(config);
        break;

      case ActionType.SEND_SLACK:
        await this.executeSendSlack(config);
        break;

      case ActionType.TRIGGER_WEBHOOK:
        await this.executeTriggerWebhook(config, context);
        break;

      case ActionType.CREATE_NOTIFICATION:
        await this.executeCreateNotification(config);
        break;

      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  /**
   * Execute send email action
   */
  private async executeSendEmail(config: Record<string, any>): Promise<void> {
    const { to, subject, body, template, from } = config;

    // Use template if provided, otherwise use body
    const html = template ? this.renderTemplate(template, config) : body;

    await emailService.sendEmail(to, subject, html, from);
  }

  /**
   * Execute send Slack message action
   */
  private async executeSendSlack(config: Record<string, any>): Promise<void> {
    const { channel, userId, message, template } = config;

    // Use template if provided, otherwise use message
    const text = template ? this.renderTemplate(template, config) : message;

    if (channel) {
      await slackService.sendTextMessage(channel, text);
    } else if (userId) {
      // For direct messages, use the user ID as the channel
      await slackService.sendTextMessage(userId, text);
    } else {
      throw new Error('Either channel or userId must be provided for Slack action');
    }
  }

  /**
   * Execute trigger webhook action
   */
  private async executeTriggerWebhook(
    config: Record<string, any>,
    context: AutomationContext
  ): Promise<void> {
    const { webhookId, url, method = 'POST', headers = {}, payload } = config;

    // Build webhook payload
    const webhookPayload = payload || this.buildDataObject(context);

    if (webhookId) {
      await webhookService.triggerWebhook(webhookId, webhookPayload);
    } else if (url) {
      // Direct HTTP call
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(webhookPayload),
      });

      if (!response.ok) {
        throw new Error(`Webhook request failed: ${response.status} ${response.statusText}`);
      }
    } else {
      throw new Error('Either webhookId or url must be provided for webhook action');
    }
  }

  /**
   * Execute create notification action
   */
  private async executeCreateNotification(config: Record<string, any>): Promise<void> {
    // This would integrate with a notification repository/service
    // For now, just log it
    logger.info('Creating notification:', config);
    // TODO: Implement notification creation when notification repository is available
  }

  /**
   * Execute a rule against context
   */
  async executeRule(
    rule: AutomationRule,
    context: AutomationContext
  ): Promise<RuleExecutionResult> {
    const startTime = Date.now();

    try {
      // Check if rule is active
      if (rule.status !== AutomationRuleStatus.ACTIVE) {
        return {
          ruleId: rule.id,
          ruleName: rule.name,
          success: false,
          conditionsMet: false,
          actionsExecuted: 0,
          actionsFailed: 0,
          error: `Rule is not active (status: ${rule.status})`,
          executionTime: Date.now() - startTime,
        };
      }

      // Parse and validate rule
      const validation = this.parseRule(rule);
      if (!validation.valid) {
        return {
          ruleId: rule.id,
          ruleName: rule.name,
          success: false,
          conditionsMet: false,
          actionsExecuted: 0,
          actionsFailed: 0,
          error: `Rule validation failed: ${validation.errors.join(', ')}`,
          executionTime: Date.now() - startTime,
        };
      }

      // Evaluate conditions
      const conditionsMet = this.evaluateConditions(rule.conditions, context);

      if (!conditionsMet) {
        return {
          ruleId: rule.id,
          ruleName: rule.name,
          success: true,
          conditionsMet: false,
          actionsExecuted: 0,
          actionsFailed: 0,
          executionTime: Date.now() - startTime,
        };
      }

      // Execute actions
      const actionResults = await this.executeActions(rule.actions, context);

      return {
        ruleId: rule.id,
        ruleName: rule.name,
        success: actionResults.failed === 0,
        conditionsMet: true,
        actionsExecuted: actionResults.executed,
        actionsFailed: actionResults.failed,
        executionTime: Date.now() - startTime,
        details: {
          actionResults: actionResults.results,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`Error executing rule ${rule.id}:`, error);

      return {
        ruleId: rule.id,
        ruleName: rule.name,
        success: false,
        conditionsMet: false,
        actionsExecuted: 0,
        actionsFailed: 0,
        error: errorMessage,
        executionTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Build data object from context
   */
  private buildDataObject(context: AutomationContext): Record<string, any> {
    const data: Record<string, any> = {};

    if (context.event) {
      data.event = context.event;
      data.eventType = context.event.type;
      data.eventPayload = context.event.payload;
      data.eventSource = context.event.source;
      data.eventTimestamp = context.event.timestamp;
    }

    if (context.webhook) {
      data.webhook = context.webhook;
      data.webhookPayload = context.webhook.payload;
      data.webhookHeaders = context.webhook.headers;
    }

    if (context.schedule) {
      data.schedule = context.schedule;
      data.executionTime = context.schedule.executionTime;
    }

    if (context.metadata) {
      data.metadata = context.metadata;
    }

    return data;
  }

  /**
   * Get nested value from object using dot notation
   */
  private getNestedValue(obj: Record<string, any>, path: string): any {
    const keys = path.split('.');
    let value: any = obj;

    for (const key of keys) {
      if (value === null || value === undefined) {
        return undefined;
      }
      value = value[key];
    }

    return value;
  }

  /**
   * Interpolate variables in config using context data
   */
  private interpolateVariables(
    config: Record<string, any>,
    context: AutomationContext
  ): Record<string, any> {
    const data = this.buildDataObject(context);
    const interpolated: Record<string, any> = {};

    for (const [key, value] of Object.entries(config)) {
      if (typeof value === 'string') {
        interpolated[key] = this.interpolateString(value, data);
      } else if (typeof value === 'object' && value !== null) {
        interpolated[key] = this.interpolateVariables(value, context);
      } else {
        interpolated[key] = value;
      }
    }

    return interpolated;
  }

  /**
   * Interpolate variables in a string
   * Supports {{variable}} syntax
   */
  private interpolateString(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const value = this.getNestedValue(data, path.trim());
      return value !== undefined ? String(value) : match;
    });
  }

  /**
   * Render template with data
   */
  private renderTemplate(template: string, data: Record<string, any>): string {
    return this.interpolateString(template, data);
  }

  /**
   * Check if a rule should be triggered based on trigger type and context
   */
  shouldTriggerRule(rule: AutomationRule, context: AutomationContext): boolean {
    switch (rule.triggerType) {
      case TriggerType.EVENT:
        if (!context.event) {
          return false;
        }
        // Check if event type matches
        const eventType = rule.triggerConfig.eventType;
        if (eventType && context.event.type !== eventType) {
          return false;
        }
        // Check if event source matches (if specified)
        const eventSource = rule.triggerConfig.eventSource;
        if (eventSource && context.event.source !== eventSource) {
          return false;
        }
        return true;

      case TriggerType.WEBHOOK:
        if (!context.webhook) {
          return false;
        }
        // Webhook triggers are always executed when webhook context is present
        return true;

      case TriggerType.SCHEDULE:
        if (!context.schedule) {
          return false;
        }
        // Schedule triggers are always executed when schedule context is present
        return true;

      default:
        logger.warn(`Unknown trigger type: ${rule.triggerType}`);
        return false;
    }
  }
}

// Export singleton instance
export const automationRulesEngine = new AutomationRulesEngine();

