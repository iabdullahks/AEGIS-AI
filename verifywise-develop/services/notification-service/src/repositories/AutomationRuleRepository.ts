import {
  AutomationRule,
  AutomationRuleCreationAttributes,
  AutomationRuleStatus,
  TriggerType,
} from '../models/AutomationRule';
import { logger } from '../utils/logger';

/**
 * Repository for managing automation rules
 */
export class AutomationRuleRepository {
  /**
   * Find all automation rules for an organization
   */
  async findByOrganization(
    organizationId: string,
    options?: {
      status?: AutomationRuleStatus;
      triggerType?: TriggerType;
      limit?: number;
      offset?: number;
    }
  ): Promise<AutomationRule[]> {
    const where: any = { organizationId };

    if (options?.status) {
      where.status = options.status;
    }

    if (options?.triggerType) {
      where.triggerType = options.triggerType;
    }

    return await AutomationRule.findAll({
      where,
      limit: options?.limit,
      offset: options?.offset,
      order: [
        ['priority', 'DESC'],
        ['createdAt', 'DESC'],
      ],
    });
  }

  /**
   * Find automation rule by ID
   */
  async findById(id: string): Promise<AutomationRule | null> {
    return await AutomationRule.findByPk(id);
  }

  /**
   * Find active rules for a specific trigger type
   */
  async findActiveByTriggerType(
    organizationId: string,
    triggerType: TriggerType
  ): Promise<AutomationRule[]> {
    return await AutomationRule.findAll({
      where: {
        organizationId,
        triggerType,
        status: AutomationRuleStatus.ACTIVE,
      },
      order: [['priority', 'DESC']],
    });
  }

  /**
   * Find all active rules for a specific trigger type (across all organizations)
   */
  async findByTriggerType(triggerType: TriggerType): Promise<AutomationRule[]> {
    return await AutomationRule.findAll({
      where: {
        triggerType,
        status: AutomationRuleStatus.ACTIVE,
      },
      order: [['priority', 'DESC']],
    });
  }

  /**
   * Find active rules for a specific event type
   */
  async findActiveByEventType(
    organizationId: string,
    eventType: string
  ): Promise<AutomationRule[]> {
    return await AutomationRule.findAll({
      where: {
        organizationId,
        triggerType: TriggerType.EVENT,
        status: AutomationRuleStatus.ACTIVE,
        triggerConfig: {
          eventType,
        },
      },
      order: [['priority', 'DESC']],
    });
  }

  /**
   * Create a new automation rule
   */
  async create(
    data: AutomationRuleCreationAttributes
  ): Promise<AutomationRule> {
    try {
      const rule = await AutomationRule.create(data);
      logger.info(`Created automation rule: ${rule.id}`);
      return rule;
    } catch (error) {
      logger.error('Failed to create automation rule:', error);
      throw error;
    }
  }

  /**
   * Update an automation rule
   */
  async update(
    id: string,
    data: Partial<AutomationRuleCreationAttributes>
  ): Promise<AutomationRule | null> {
    try {
      const rule = await this.findById(id);
      if (!rule) {
        return null;
      }

      await rule.update(data);
      logger.info(`Updated automation rule: ${id}`);
      return rule;
    } catch (error) {
      logger.error(`Failed to update automation rule ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete an automation rule
   */
  async delete(id: string): Promise<boolean> {
    try {
      const rule = await this.findById(id);
      if (!rule) {
        return false;
      }

      await rule.destroy();
      logger.info(`Deleted automation rule: ${id}`);
      return true;
    } catch (error) {
      logger.error(`Failed to delete automation rule ${id}:`, error);
      throw error;
    }
  }

  /**
   * Update rule execution statistics
   */
  async updateExecutionStats(
    id: string,
    success: boolean,
    errorMessage?: string
  ): Promise<void> {
    try {
      const rule = await this.findById(id);
      if (!rule) {
        return;
      }

      const updates: any = {
        executionCount: rule.executionCount + 1,
        lastExecutedAt: new Date(),
      };

      if (success) {
        updates.lastSuccessAt = new Date();
        updates.errorMessage = null;
      } else {
        updates.lastFailureAt = new Date();
        updates.errorMessage = errorMessage;
      }

      await rule.update(updates);
    } catch (error) {
      logger.error(`Failed to update execution stats for rule ${id}:`, error);
      throw error;
    }
  }

  /**
   * Pause an automation rule
   */
  async pause(id: string): Promise<AutomationRule | null> {
    return await this.update(id, { status: AutomationRuleStatus.PAUSED });
  }

  /**
   * Resume an automation rule
   */
  async resume(id: string): Promise<AutomationRule | null> {
    return await this.update(id, { status: AutomationRuleStatus.ACTIVE });
  }

  /**
   * Deactivate an automation rule
   */
  async deactivate(id: string): Promise<AutomationRule | null> {
    return await this.update(id, { status: AutomationRuleStatus.INACTIVE });
  }

  /**
   * Get rule execution statistics
   */
  async getExecutionStats(id: string): Promise<{
    executionCount: number;
    lastExecutedAt?: Date;
    lastSuccessAt?: Date;
    lastFailureAt?: Date;
    errorMessage?: string;
  } | null> {
    const rule = await this.findById(id);
    if (!rule) {
      return null;
    }

    return {
      executionCount: rule.executionCount,
      lastExecutedAt: rule.lastExecutedAt,
      lastSuccessAt: rule.lastSuccessAt,
      lastFailureAt: rule.lastFailureAt,
      errorMessage: rule.errorMessage,
    };
  }

  /**
   * Count automation rules by organization
   */
  async countByOrganization(
    organizationId: string,
    status?: AutomationRuleStatus
  ): Promise<number> {
    const where: any = { organizationId };
    if (status) {
      where.status = status;
    }

    return await AutomationRule.count({ where });
  }

  /**
   * Find rules by creator
   */
  async findByCreator(
    createdBy: string,
    options?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<AutomationRule[]> {
    return await AutomationRule.findAll({
      where: { createdBy },
      limit: options?.limit,
      offset: options?.offset,
      order: [['createdAt', 'DESC']],
    });
  }
}

// Export singleton instance
export const automationRuleRepository = new AutomationRuleRepository();

