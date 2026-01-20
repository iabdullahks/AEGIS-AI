import { Router } from 'express';
import { webhookController } from '../controllers/WebhookController';

const router = Router();

/**
 * Webhook Management Routes
 * Base path: /api/webhooks
 */

// Get all webhooks for an organization
router.get('/organization/:organizationId', (req, res) =>
  webhookController.getWebhooks(req, res)
);

// Get a specific webhook
router.get('/:id', (req, res) => webhookController.getWebhook(req, res));

// Create a new webhook
router.post('/', (req, res) => webhookController.createWebhook(req, res));

// Update a webhook
router.put('/:id', (req, res) => webhookController.updateWebhook(req, res));

// Delete a webhook
router.delete('/:id', (req, res) => webhookController.deleteWebhook(req, res));

// Test a webhook
router.post('/:id/test', (req, res) => webhookController.testWebhook(req, res));

// Get webhook statistics
router.get('/:id/stats', (req, res) => webhookController.getWebhookStats(req, res));

// Reset webhook (clear failure count and reactivate)
router.post('/:id/reset', (req, res) => webhookController.resetWebhook(req, res));

// Manually trigger a webhook
router.post('/:id/trigger', (req, res) => webhookController.triggerWebhook(req, res));

export default router;
