import { automationRuleRepository } from '../repositories/AutomationRuleRepository';
import {
  automationRulesEngine,
  AutomationContext,
  RuleExecutionResult,
} from './AutomationRulesEngine';
import { TriggerType } from '../models/AutomationRule';
import { logger } from '../utils/logger';

/**
 * Service for managing and executing automation rules
 * Integrates the automation rules engine with event consumption
 */
export class AutomationRuleService {
  /**
   * Process an event and execute matching automation rules
   */
  async processEvent(
    organizationId: string,
    event: {
      type: string;
      payload: Record<string, any>;
      source: string;
      timestamp: Date;
    }
  ): Promise<RuleExecutionResult[]> {
    try {
      logger.info(`Processing event ${event.type} for organization ${organizationId}`);

      // Find active rules for this event type
      const rules = await automationRuleRepository.findActiveByEventType(
        organizationId,
        event.type
      );

      if (rules.length === 0) {
        logger.debug(`No automation rules found for event type: ${event.type}`);
        return [];
      }

      logger.info(`Found ${rules.length} automation rules for event ${event.type}`);

      // Build context for rule execution
      const context: AutomationContext = {
        event,
        metadata: {
          organizationId,
        },
      };

      // Execute each rule
      const results: RuleExecutionResult[] = [];
      for (const rule of rules) {
        try {
          // Check if rule should be triggered
          if (!automationRulesEngine.shouldTriggerRule(rule, context)) {
            logger.debug(`Rule ${rule.id} should not be triggered for this event`);
            continue;
          }

          // Execute the rule
          const result = await automationRulesEngine.executeRule(rule, context);
          results.push(result);

          // Update execution statistics
          await automationRuleRepository.updateExecutionStats(
            rule.id,
            result.success,
            result.error
          );

          logger.info(`Executed rule ${rule.id} (${rule.name}):`, {
            success: result.success,
            conditionsMet: result.conditionsMet,
            actionsExecuted: result.actionsExecuted,
            actionsFailed: result.actionsFailed,
          });
        } catch (error) {
          logger.error(`Error executing rule ${rule.id}:`, error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          
          // Update execution statistics with failure
          await automationRuleRepository.updateExecutionStats(
            rule.id,
            false,
            errorMessage
          );

          results.push({
            ruleId: rule.id,
            ruleName: rule.name,
            success: false,
            conditionsMet: false,
            actionsExecuted: 0,
            actionsFailed: 0,
            error: errorMessage,
            executionTime: 0,
          });
        }
      }

      return results;
    } catch (error) {
      logger.error('Error processing event for automation rules:', error);
      throw error;
    }
  }

  /**
   * Process a webhook trigger and execute matching automation rules
   */
  async processWebhook(
    organizationId: string,
    webhookId: string,
    payload: Record<string, any>,
    headers: Record<string, string>
  ): Promise<RuleExecutionResult[]> {
    try {
      logger.info(`Processing webhook ${webhookId} for organization ${organizationId}`);

      // Find active rules for webhook triggers
      const rules = await automationRuleRepository.findActiveByTriggerType(
        organizationId,
        TriggerType.WEBHOOK
      );

      // Filter rules that match this webhook
      const matchingRules = rules.filter(
        (rule) => rule.triggerConfig.webhookId === webhookId
      );

      if (matchingRules.length === 0) {
        logger.debug(`No automation rules found for webhook: ${webhookId}`);
        return [];
      }

      logger.info(`Found ${matchingRules.length} automation rules for webhook ${webhookId}`);

      // Build context for rule execution
      const context: AutomationContext = {
        webhook: {
          payload,
          headers,
        },
        metadata: {
          organizationId,
          webhookId,
        },
      };

      // Execute each rule
      const results: RuleExecutionResult[] = [];
      for (const rule of matchingRules) {
        try {
          // Execute the rule
          const result = await automationRulesEngine.executeRule(rule, context);
          results.push(result);

          // Update execution statistics
          await automationRuleRepository.updateExecutionStats(
            rule.id,
            result.success,
            result.error
          );

          logger.info(`Executed rule ${rule.id} (${rule.name}):`, {
            success: result.success,
            conditionsMet: result.conditionsMet,
            actionsExecuted: result.actionsExecuted,
            actionsFailed: result.actionsFailed,
          });
        } catch (error) {
          logger.error(`Error executing rule ${rule.id}:`, error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          
          // Update execution statistics with failure
          await automationRuleRepository.updateExecutionStats(
            rule.id,
            false,
            errorMessage
          );

          results.push({
            ruleId: rule.id,
            ruleName: rule.name,
            success: false,
            conditionsMet: false,
            actionsExecuted: 0,
            actionsFailed: 0,
            error: errorMessage,
            executionTime: 0,
          });
        }
      }

      return results;
    } catch (error) {
      logger.error('Error processing webhook for automation rules:', error);
      throw error;
    }
  }

  /**
   * Process a scheduled trigger and execute matching automation rules
   */
  async processSchedule(
    organizationId: string,
    executionTime: Date
  ): Promise<RuleExecutionResult[]> {
    try {
      logger.info(`Processing scheduled rules for organization ${organizationId}`);

      // Find active rules for schedule triggers
      const rules = await automationRuleRepository.findActiveByTriggerType(
        organizationId,
        TriggerType.SCHEDULE
      );

      if (rules.length === 0) {
        logger.debug('No scheduled automation rules found');
        return [];
      }

      logger.info(`Found ${rules.length} scheduled automation rules`);

      // Build context for rule execution
      const context: AutomationContext = {
        schedule: {
          executionTime,
        },
        metadata: {
          organizationId,
        },
      };

      // Execute each rule
      const results: RuleExecutionResult[] = [];
      for (const rule of rules) {
        try {
          // Execute the rule
          const result = await automationRulesEngine.executeRule(rule, context);
          results.push(result);

          // Update execution statistics
          await automationRuleRepository.updateExecutionStats(
            rule.id,
            result.success,
            result.error
          );

          logger.info(`Executed rule ${rule.id} (${rule.name}):`, {
            success: result.success,
            conditionsMet: result.conditionsMet,
            actionsExecuted: result.actionsExecuted,
            actionsFailed: result.actionsFailed,
          });
        } catch (error) {
          logger.error(`Error executing rule ${rule.id}:`, error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          
          // Update execution statistics with failure
          await automationRuleRepository.updateExecutionStats(
            rule.id,
            false,
            errorMessage
          );

          results.push({
            ruleId: rule.id,
            ruleName: rule.name,
            success: false,
            conditionsMet: false,
            actionsExecuted: 0,
            actionsFailed: 0,
            error: errorMessage,
            executionTime: 0,
          });
        }
      }

      return results;
    } catch (error) {
      logger.error('Error processing scheduled automation rules:', error);
      throw error;
    }
  }

  /**
   * Get all active rules for an organization
   */
  async getActiveRules(organizationId: string) {
    return await automationRuleRepository.findByOrganization(organizationId, {
      status: 'active' as any,
    });
  }

  /**
   * Get rules by trigger type
   */
  async getRulesByTriggerType(organizationId: string, triggerType: TriggerType) {
    return await automationRuleRepository.findActiveByTriggerType(
      organizationId,
      triggerType
    );
  }
}

// Export singleton instance
export const automationRuleService = new AutomationRuleService();
