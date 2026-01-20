import { Router } from 'express';
import { RiskController } from '../controllers/RiskController';
import { body, param, query } from 'express-validator';
import { validate } from '../middleware/validation';

const router = Router();
const riskController = new RiskController();

// Validation rules
const createRiskValidation = [
  body('title').isString().trim().isLength({ min: 1, max: 255 }),
  body('description').isString().trim().isLength({ min: 1 }),
  body('category').isIn(['technical', 'operational', 'compliance', 'security', 'privacy', 'ethical', 'financial', 'reputational']),
  body('severity').isIn(['critical', 'high', 'medium', 'low']),
  body('likelihood').isIn(['very_high', 'high', 'medium', 'low', 'very_low']),
  body('ownerId').isUUID(),
  body('relatedEntityType').isIn(['project', 'model', 'vendor']),
  body('relatedEntityId').isUUID(),
  validate
];

const updateRiskValidation = [
  param('id').isUUID(),
  body('title').optional().isString().trim().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().trim().isLength({ min: 1 }),
  body('category').optional().isIn(['technical', 'operational', 'compliance', 'security', 'privacy', 'ethical', 'financial', 'reputational']),
  body('severity').optional().isIn(['critical', 'high', 'medium', 'low']),
  body('likelihood').optional().isIn(['very_high', 'high', 'medium', 'low', 'very_low']),
  body('status').optional().isIn(['identified', 'assessed', 'mitigating', 'mitigated', 'accepted', 'closed']),
  validate
];

const idValidation = [
  param('id').isUUID(),
  validate
];

const entityValidation = [
  param('entityType').isIn(['project', 'model', 'vendor']),
  param('entityId').isUUID(),
  validate
];

// Routes
router.post('/', createRiskValidation, riskController.createRisk);
router.get('/', riskController.getAllRisks);
router.get('/high-priority', riskController.getHighPriorityRisks);
router.get('/statistics', riskController.getRiskStatistics);
router.get('/:id', idValidation, riskController.getRiskById);
router.put('/:id', updateRiskValidation, riskController.updateRisk);
router.delete('/:id', idValidation, riskController.deleteRisk);
router.get('/entity/:entityType/:entityId', entityValidation, riskController.getRisksByEntity);

export default router;
