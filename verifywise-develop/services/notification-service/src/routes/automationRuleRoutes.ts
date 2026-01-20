import { Router } from 'express';
import { automationRuleController } from '../controllers/AutomationRuleController';

const router = Router();

/**
 * Automation Rules Routes
 * Base path: /api/automation-rules
 */

// Validate a rule without saving
router.post('/validate', (req, res) => automationRuleController.validate(req, res));

// Test a rule without saving
router.post('/test', (req, res) => automationRuleController.test(req, res));

// Get all automation rules for an organization
router.get('/organization/:organizationId', (req, res) =>
  automationRuleController.getAll(req, res)
);

// Get count of automation rules for an organization
router.get('/organization/:organizationId/count', (req, res) =>
  automationRuleController.getCount(req, res)
);

// Get a single automation rule by ID
router.get('/:id', (req, res) => automationRuleController.getById(req, res));

// Get execution statistics for a rule
router.get('/:id/stats', (req, res) => automationRuleController.getStats(req, res));

// Create a new automation rule
router.post('/', (req, res) => automationRuleController.create(req, res));

// Update an automation rule
router.put('/:id', (req, res) => automationRuleController.update(req, res));

// Delete an automation rule
router.delete('/:id', (req, res) => automationRuleController.delete(req, res));

// Pause an automation rule
router.post('/:id/pause', (req, res) => automationRuleController.pause(req, res));

// Resume an automation rule
router.post('/:id/resume', (req, res) => automationRuleController.resume(req, res));

export default router;
