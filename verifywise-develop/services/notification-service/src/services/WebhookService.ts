import axios, { AxiosError } from 'axios';
import crypto from 'crypto';
import { Webhook, WebhookStatus } from '../models/Webhook';
import { logger } from '../utils/logger';

export interface WebhookPayload {
  event: string;
  timestamp: Date;
  data: any;
  metadata?: Record<string, any>;
}

export interface WebhookTriggerResult {
  success: boolean;
  statusCode?: number;
  error?: string;
  retries: number;
}

export class WebhookService {
  /**
   * Trigger a webhook with the given payload
   */
  async triggerWebhook(
    webhook: Webhook,
    payload: WebhookPayload
  ): Promise<WebhookTriggerResult> {
    const retryConfig = webhook.retryConfig || {
      maxRetries: 3,
      retryDelay: 1000,
      backoffMultiplier: 2,
    };

    let lastError: string | undefined;
    let lastStatusCode: number | undefined;
    let retries = 0;

    // Update last triggered timestamp
    await webhook.update({ lastTriggeredAt: new Date() });

    for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
      try {
        const result = await this.sendWebhookRequest(webhook, payload);
        
        // Success - update webhook stats
        await webhook.update({
          lastSuccessAt: new Date(),
          successCount: webhook.successCount + 1,
          failureCount: 0, // Reset failure count on success
        });

        logger.info('Webhook triggered successfully', {
          webhookId: webhook.id,
          webhookName: webhook.name,
          event: payload.event,
          statusCode: result.statusCode,
          attempt: attempt + 1,
        });

        return {
          success: true,
          statusCode: result.statusCode,
          retries: attempt,
        };
      } catch (error) {
        retries = attempt;
        lastError = this.extractErrorMessage(error);
        lastStatusCode = this.extractStatusCode(error);

        logger.warn('Webhook trigger attempt failed', {
          webhookId: webhook.id,
          webhookName: webhook.name,
          event: payload.event,
          attempt: attempt + 1,
          maxRetries: retryConfig.maxRetries + 1,
          error: lastError,
          statusCode: lastStatusCode,
        });

        // If this is not the last attempt, wait before retrying
        if (attempt < retryConfig.maxRetries) {
          const delay = retryConfig.retryDelay * Math.pow(retryConfig.backoffMultiplier, attempt);
          await this.sleep(delay);
        }
      }
    }

    // All retries failed - update webhook stats
    const newFailureCount = webhook.failureCount + 1;
    const updateData: any = {
      lastFailureAt: new Date(),
      failureCount: newFailureCount,
    };

    // Disable webhook if it has failed too many times
    if (newFailureCount >= 10) {
      updateData.status = WebhookStatus.FAILED;
      logger.error('Webhook disabled due to repeated failures', {
        webhookId: webhook.id,
        webhookName: webhook.name,
        failureCount: newFailureCount,
      });
    }

    await webhook.update(updateData);

    logger.error('Webhook trigger failed after all retries', {
      webhookId: webhook.id,
      webhookName: webhook.name,
      event: payload.event,
      retries,
      error: lastError,
      statusCode: lastStatusCode,
    });

    return {
      success: false,
      statusCode: lastStatusCode,
      error: lastError,
      retries,
    };
  }

  /**
   * Trigger all webhooks subscribed to a specific event
   */
  async triggerWebhooksForEvent(
    event: string,
    data: any,
    organizationId?: string
  ): Promise<void> {
    const whereClause: any = {
      status: WebhookStatus.ACTIVE,
      events: { $contains: [event] },
    };

    if (organizationId) {
      whereClause.organizationId = organizationId;
    }

    const webhooks = await Webhook.findAll({ where: whereClause });

    if (webhooks.length === 0) {
      logger.debug('No active webhooks found for event', { event, organizationId });
      return;
    }

    logger.info('Triggering webhooks for event', {
      event,
      organizationId,
      webhookCount: webhooks.length,
    });

    const payload: WebhookPayload = {
      event,
      timestamp: new Date(),
      data,
      metadata: {
        organizationId,
      },
    };

    // Trigger all webhooks in parallel
    const results = await Promise.allSettled(
      webhooks.map((webhook) => this.triggerWebhook(webhook, payload))
    );

    // Log summary
    const successful = results.filter((r) => r.status === 'fulfilled' && r.value.success).length;
    const failed = results.length - successful;

    logger.info('Webhook trigger batch completed', {
      event,
      total: webhooks.length,
      successful,
      failed,
    });
  }

  /**
   * Send the actual HTTP request to the webhook URL
   */
  private async sendWebhookRequest(
    webhook: Webhook,
    payload: WebhookPayload
  ): Promise<{ statusCode: number }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'VerifyWise-Webhook/1.0',
      ...webhook.headers,
    };

    // Add signature if secret is configured
    if (webhook.secret) {
      const signature = this.generateSignature(payload, webhook.secret);
      headers['X-Webhook-Signature'] = signature;
    }

    const response = await axios({
      method: webhook.method,
      url: webhook.url,
      data: payload,
      headers,
      timeout: 30000, // 30 second timeout
      validateStatus: (status) => status >= 200 && status < 300,
    });

    return { statusCode: response.status };
  }

  /**
   * Generate HMAC signature for webhook payload
   */
  private generateSignature(payload: WebhookPayload, secret: string): string {
    const payloadString = JSON.stringify(payload);
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(payloadString);
    return `sha256=${hmac.digest('hex')}`;
  }

  /**
   * Extract error message from various error types
   */
  private extractErrorMessage(error: any): string {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      if (axiosError.response) {
        return `HTTP ${axiosError.response.status}: ${axiosError.response.statusText}`;
      } else if (axiosError.request) {
        return 'No response received from webhook endpoint';
      } else {
        return axiosError.message;
      }
    }
    return error?.message || 'Unknown error';
  }

  /**
   * Extract HTTP status code from error
   */
  private extractStatusCode(error: any): number | undefined {
    if (axios.isAxiosError(error)) {
      return (error as AxiosError).response?.status;
    }
    return undefined;
  }

  /**
   * Sleep for a specified duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Test a webhook by sending a test payload
   */
  async testWebhook(webhook: Webhook): Promise<WebhookTriggerResult> {
    const testPayload: WebhookPayload = {
      event: 'webhook.test',
      timestamp: new Date(),
      data: {
        message: 'This is a test webhook from VerifyWise',
        webhookId: webhook.id,
        webhookName: webhook.name,
      },
    };

    return this.triggerWebhook(webhook, testPayload);
  }

  /**
   * Get webhook statistics
   */
  async getWebhookStats(webhookId: string): Promise<{
    successCount: number;
    failureCount: number;
    lastTriggeredAt?: Date;
    lastSuccessAt?: Date;
    lastFailureAt?: Date;
    status: WebhookStatus;
  } | null> {
    const webhook = await Webhook.findByPk(webhookId);
    if (!webhook) {
      return null;
    }

    return {
      successCount: webhook.successCount,
      failureCount: webhook.failureCount,
      lastTriggeredAt: webhook.lastTriggeredAt,
      lastSuccessAt: webhook.lastSuccessAt,
      lastFailureAt: webhook.lastFailureAt,
      status: webhook.status,
    };
  }

  /**
   * Reset webhook failure count and reactivate if needed
   */
  async resetWebhook(webhookId: string): Promise<boolean> {
    const webhook = await Webhook.findByPk(webhookId);
    if (!webhook) {
      return false;
    }

    await webhook.update({
      failureCount: 0,
      status: WebhookStatus.ACTIVE,
    });

    logger.info('Webhook reset', { webhookId, webhookName: webhook.name });
    return true;
  }
}

export const webhookService = new WebhookService();
