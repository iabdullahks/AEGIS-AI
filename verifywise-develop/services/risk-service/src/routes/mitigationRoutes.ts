import { Router } from 'express';
import { RiskMitigationController } from '../controllers/RiskMitigationController';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validation';

const router = Router();
const mitigationController = new RiskMitigationController();

// Validation rules
const createMitigationValidation = [
  body('riskId').isUUID(),
  body('strategy').isString().trim().isLength({ min: 1 }),
  body('assignedTo').optional().isUUID(),
  body('notes').optional().isString(),
  validate
];

const updateMitigationValidation = [
  param('id').isUUID(),
  body('strategy').optional().isString().trim().isLength({ min: 1 }),
  body('status').optional().isIn(['planned', 'in_progress', 'implemented', 'verified', 'failed']),
  body('implementationDate').optional().isISO8601(),
  body('effectiveness').optional().isFloat({ min: 0, max: 100 }),
  body('assignedTo').optional().isUUID(),
  body('notes').optional().isString(),
  validate
];

const idValidation = [
  param('id').isUUID(),
  validate
];

const riskIdValidation = [
  param('riskId').isUUID(),
  validate
];

const assigneeIdValidation = [
  param('assigneeId').isUUID(),
  validate
];

const measureEffectivenessValidation = [
  param('id').isUUID(),
  body('effectiveness').isFloat({ min: 0, max: 100 }),
  validate
];

// Routes
router.post('/', createMitigationValidation, mitigationController.createMitigation);
router.get('/', mitigationController.getAllMitigations);
router.get('/statistics', mitigationController.getMitigationStatistics);
router.get('/:id', idValidation, mitigationController.getMitigationById);
router.put('/:id', updateMitigationValidation, mitigationController.updateMitigation);
router.delete('/:id', idValidation, mitigationController.deleteMitigation);
router.get('/risk/:riskId', riskIdValidation, mitigationController.getMitigationsByRisk);
router.get('/assignee/:assigneeId', assigneeIdValidation, mitigationController.getMitigationsByAssignee);
router.post('/:id/measure', measureEffectivenessValidation, mitigationController.measureEffectiveness);

export default router;
