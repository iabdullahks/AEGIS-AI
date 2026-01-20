import { Request, Response } from 'express';
import { automationRuleRepository } from '../repositories/AutomationRuleRepository';
import { automationRulesEngine } from '../services/AutomationRulesEngine';
import {
  AutomationRuleCreationAttributes,
  AutomationRuleStatus,
  TriggerType,
} from '../models/AutomationRule';
import { logger } from '../utils/logger';

/**
 * Controller for automation rules management
 */
export class AutomationRuleController {
  /**
   * Get all automation rules for an organization
   */
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const { organizationId } = req.params;
      const { status, triggerType, limit, offset } = req.query;

      const rules = await automationRuleRepository.findByOrganization(
        organizationId,
        {
          status: status as AutomationRuleStatus,
          triggerType: triggerType as TriggerType,
          limit: limit ? parseInt(limit as string) : undefined,
          offset: offset ? parseInt(offset as string) : undefined,
        }
      );

      res.json({
        success: true,
        data: rules,
        count: rules.length,
      });
    } catch (error) {
      logger.error('Error fetching automation rules:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch automation rules',
      });
    }
  }

  /**
   * Get a single automation rule by ID
   */
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const rule = await automationRuleRepository.findById(id);

      if (!rule) {
        res.status(404).json({
          success: false,
          error: 'Automation rule not found',
        });
        return;
      }

      res.json({
        success: true,
        data: rule,
      });
    } catch (error) {
      logger.error('Error fetching automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch automation rule',
      });
    }
  }

  /**
   * Create a new automation rule
   */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const ruleData: AutomationRuleCreationAttributes = req.body;

      // Validate the rule before creating
      const validation = automationRulesEngine.parseRule(ruleData as any);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          error: 'Invalid automation rule',
          details: validation.errors,
        });
        return;
      }

      const rule = await automationRuleRepository.create(ruleData);

      res.status(201).json({
        success: true,
        data: rule,
      });
    } catch (error) {
      logger.error('Error creating automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create automation rule',
      });
    }
  }

  /**
   * Update an automation rule
   */
  async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const updateData: Partial<AutomationRuleCreationAttributes> = req.body;

      // If updating rule logic, validate it
      if (updateData.conditions || updateData.actions || updateData.triggerConfig) {
        const existingRule = await automationRuleRepository.findById(id);
        if (!existingRule) {
          res.status(404).json({
            success: false,
            error: 'Automation rule not found',
          });
          return;
        }

        // Merge with existing data for validation
        const mergedRule = {
          ...existingRule.toJSON(),
          ...updateData,
        };

        const validation = automationRulesEngine.parseRule(mergedRule as any);
        if (!validation.valid) {
          res.status(400).json({
            success: false,
            error: 'Invalid automation rule update',
            details: validation.errors,
          });
          return;
        }
      }

      const rule = await automationRuleRepository.update(id, updateData);

      if (!rule) {
        res.status(404).json({
          success: false,
          error: 'Automation rule not found',
        });
        return;
      }

      res.json({
        success: true,
        data: rule,
      });
    } catch (error) {
      logger.error('Error updating automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update automation rule',
      });
    }
  }

  /**
   * Delete an automation rule
   */
  async delete(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const deleted = await automationRuleRepository.delete(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: 'Automation rule not found',
        });
        return;
      }

      res.json({
        success: true,
        message: 'Automation rule deleted successfully',
      });
    } catch (error) {
      logger.error('Error deleting automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete automation rule',
      });
    }
  }

  /**
   * Pause an automation rule
   */
  async pause(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const rule = await automationRuleRepository.pause(id);

      if (!rule) {
        res.status(404).json({
          success: false,
          error: 'Automation rule not found',
        });
        return;
      }

      res.json({
        success: true,
        data: rule,
        message: 'Automation rule paused successfully',
      });
    } catch (error) {
      logger.error('Error pausing automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to pause automation rule',
      });
    }
  }

  /**
   * Resume an automation rule
   */
  async resume(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const rule = await automationRuleRepository.resume(id);

      if (!rule) {
        res.status(404).json({
          success: false,
          error: 'Automation rule not found',
        });
        return;
      }

      res.json({
        success: true,
        data: rule,
        message: 'Automation rule resumed successfully',
      });
    } catch (error) {
      logger.error('Error resuming automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to resume automation rule',
      });
    }
  }

  /**
   * Test an automation rule without saving
   */
  async test(req: Request, res: Response): Promise<void> {
    try {
      const { rule, context } = req.body;

      if (!rule || !context) {
        res.status(400).json({
          success: false,
          error: 'Both rule and context are required for testing',
        });
        return;
      }

      // Validate the rule
      const validation = automationRulesEngine.parseRule(rule);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          error: 'Invalid automation rule',
          details: validation.errors,
        });
        return;
      }

      // Execute the rule
      const result = await automationRulesEngine.executeRule(rule, context);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      logger.error('Error testing automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to test automation rule',
      });
    }
  }

  /**
   * Get execution statistics for a rule
   */
  async getStats(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const stats = await automationRuleRepository.getExecutionStats(id);

      if (!stats) {
        res.status(404).json({
          success: false,
          error: 'Automation rule not found',
        });
        return;
      }

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error('Error fetching automation rule stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch automation rule stats',
      });
    }
  }

  /**
   * Validate an automation rule without saving
   */
  async validate(req: Request, res: Response): Promise<void> {
    try {
      const rule = req.body;

      const validation = automationRulesEngine.parseRule(rule);

      res.json({
        success: true,
        valid: validation.valid,
        errors: validation.errors,
      });
    } catch (error) {
      logger.error('Error validating automation rule:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to validate automation rule',
      });
    }
  }

  /**
   * Get count of automation rules by organization
   */
  async getCount(req: Request, res: Response): Promise<void> {
    try {
      const { organizationId } = req.params;
      const { status } = req.query;

      const count = await automationRuleRepository.countByOrganization(
        organizationId,
        status as AutomationRuleStatus
      );

      res.json({
        success: true,
        count,
      });
    } catch (error) {
      logger.error('Error counting automation rules:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to count automation rules',
      });
    }
  }
}

// Export singleton instance
export const automationRuleController = new AutomationRuleController();
