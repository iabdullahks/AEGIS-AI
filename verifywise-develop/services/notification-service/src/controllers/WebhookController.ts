import { Request, Response } from 'express';
import { Webhook, WebhookStatus, WebhookMethod } from '../models/Webhook';
import { webhookService } from '../services/WebhookService';
import { logger } from '../utils/logger';

export class WebhookController {
  /**
   * Get all webhooks for an organization
   */
  async getWebhooks(req: Request, res: Response): Promise<void> {
    try {
      const { organizationId } = req.params;
      const { status, event } = req.query;

      const whereClause: any = { organizationId };

      if (status) {
        whereClause.status = status;
      }

      if (event) {
        whereClause.events = { $contains: [event] };
      }

      const webhooks = await Webhook.findAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
      });

      res.json({
        success: true,
        data: webhooks,
        count: webhooks.length,
      });
    } catch (error) {
      logger.error('Error fetching webhooks', { error });
      res.status(500).json({
        success: false,
        error: 'Failed to fetch webhooks',
      });
    }
  }

  /**
   * Get a specific webhook by ID
   */
  async getWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const webhook = await Webhook.findByPk(id);

      if (!webhook) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      res.json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      logger.error('Error fetching webhook', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to fetch webhook',
      });
    }
  }

  /**
   * Create a new webhook
   */
  async createWebhook(req: Request, res: Response): Promise<void> {
    try {
      const {
        organizationId,
        name,
        description,
        url,
        method = WebhookMethod.POST,
        headers,
        events,
        secret,
        retryConfig,
        metadata,
      } = req.body;

      // Validation
      if (!organizationId || !name || !url || !events || events.length === 0) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: organizationId, name, url, events',
        });
        return;
      }

      // Validate URL format
      try {
        new URL(url);
      } catch {
        res.status(400).json({
          success: false,
          error: 'Invalid URL format',
        });
        return;
      }

      // Get user ID from request (assuming auth middleware sets this)
      const createdBy = (req as any).user?.id || 'system';

      const webhook = await Webhook.create({
        organizationId,
        name,
        description,
        url,
        method,
        headers: headers || {},
        events,
        secret,
        retryConfig: retryConfig || {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
        },
        metadata: metadata || {},
        createdBy,
        status: WebhookStatus.ACTIVE,
        failureCount: 0,
        successCount: 0,
      });

      logger.info('Webhook created', {
        webhookId: webhook.id,
        webhookName: webhook.name,
        organizationId,
        events,
      });

      res.status(201).json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      logger.error('Error creating webhook', { error, body: req.body });
      res.status(500).json({
        success: false,
        error: 'Failed to create webhook',
      });
    }
  }

  /**
   * Update an existing webhook
   */
  async updateWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const {
        name,
        description,
        url,
        method,
        headers,
        events,
        secret,
        retryConfig,
        status,
        metadata,
      } = req.body;

      const webhook = await Webhook.findByPk(id);

      if (!webhook) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      // Validate URL if provided
      if (url) {
        try {
          new URL(url);
        } catch {
          res.status(400).json({
            success: false,
            error: 'Invalid URL format',
          });
          return;
        }
      }

      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (url !== undefined) updateData.url = url;
      if (method !== undefined) updateData.method = method;
      if (headers !== undefined) updateData.headers = headers;
      if (events !== undefined) updateData.events = events;
      if (secret !== undefined) updateData.secret = secret;
      if (retryConfig !== undefined) updateData.retryConfig = retryConfig;
      if (status !== undefined) updateData.status = status;
      if (metadata !== undefined) updateData.metadata = metadata;

      await webhook.update(updateData);

      logger.info('Webhook updated', {
        webhookId: webhook.id,
        webhookName: webhook.name,
        updates: Object.keys(updateData),
      });

      res.json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      logger.error('Error updating webhook', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to update webhook',
      });
    }
  }

  /**
   * Delete a webhook
   */
  async deleteWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const webhook = await Webhook.findByPk(id);

      if (!webhook) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      const webhookName = webhook.name;
      await webhook.destroy();

      logger.info('Webhook deleted', {
        webhookId: id,
        webhookName,
      });

      res.json({
        success: true,
        message: 'Webhook deleted successfully',
      });
    } catch (error) {
      logger.error('Error deleting webhook', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to delete webhook',
      });
    }
  }

  /**
   * Test a webhook by sending a test payload
   */
  async testWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const webhook = await Webhook.findByPk(id);

      if (!webhook) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      if (webhook.status !== WebhookStatus.ACTIVE) {
        res.status(400).json({
          success: false,
          error: 'Cannot test inactive webhook',
        });
        return;
      }

      const result = await webhookService.testWebhook(webhook);

      res.json({
        success: true,
        data: {
          webhookId: webhook.id,
          webhookName: webhook.name,
          testResult: result,
        },
      });
    } catch (error) {
      logger.error('Error testing webhook', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to test webhook',
      });
    }
  }

  /**
   * Get webhook statistics
   */
  async getWebhookStats(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const stats = await webhookService.getWebhookStats(id);

      if (!stats) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error('Error fetching webhook stats', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to fetch webhook statistics',
      });
    }
  }

  /**
   * Reset webhook failure count and reactivate
   */
  async resetWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const success = await webhookService.resetWebhook(id);

      if (!success) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      res.json({
        success: true,
        message: 'Webhook reset successfully',
      });
    } catch (error) {
      logger.error('Error resetting webhook', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to reset webhook',
      });
    }
  }

  /**
   * Trigger a webhook manually with custom payload
   */
  async triggerWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { event, data } = req.body;

      if (!event || !data) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: event, data',
        });
        return;
      }

      const webhook = await Webhook.findByPk(id);

      if (!webhook) {
        res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
        return;
      }

      if (webhook.status !== WebhookStatus.ACTIVE) {
        res.status(400).json({
          success: false,
          error: 'Cannot trigger inactive webhook',
        });
        return;
      }

      const payload = {
        event,
        timestamp: new Date(),
        data,
      };

      const result = await webhookService.triggerWebhook(webhook, payload);

      res.json({
        success: true,
        data: {
          webhookId: webhook.id,
          webhookName: webhook.name,
          triggerResult: result,
        },
      });
    } catch (error) {
      logger.error('Error triggering webhook', { error, webhookId: req.params.id });
      res.status(500).json({
        success: false,
        error: 'Failed to trigger webhook',
      });
    }
  }
}

export const webhookController = new WebhookController();
