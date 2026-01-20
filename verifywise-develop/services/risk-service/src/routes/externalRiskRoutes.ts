import { Router } from 'express';
import { ExternalRiskController } from '../controllers/ExternalRiskController';
import { body, query } from 'express-validator';
import { validate } from '../middleware/validation';

const router = Router();
const externalRiskController = new ExternalRiskController();

// Validation rules
const importRiskValidation = [
  body('externalRisk').isObject(),
  body('externalRisk.id').isString(),
  body('externalRisk.title').isString(),
  body('externalRisk.description').isString(),
  body('externalRisk.category').isString(),
  body('externalRisk.severity').isString(),
  body('externalRisk.source').isIn(['MIT', 'IBM']),
  body('ownerId').isUUID(),
  body('relatedEntityType').isIn(['project', 'model', 'vendor']),
  body('relatedEntityId').isUUID(),
  validate
];

const syncRisksValidation = [
  body('ownerId').isUUID(),
  body('relatedEntityType').isIn(['project', 'model', 'vendor']),
  body('relatedEntityId').isUUID(),
  body('category').optional().isString(),
  body('severity').optional().isString(),
  validate
];

const searchValidation = [
  query('keyword').isString().trim().isLength({ min: 1 }),
  validate
];

// Routes
router.get('/', externalRiskController.fetchExternalRisks);
router.get('/search', searchValidation, externalRiskController.searchExternalRisks);
router.post('/import', importRiskValidation, externalRiskController.importExternalRisk);
router.post('/sync', syncRisksValidation, externalRiskController.syncExternalRisks);

export default router;
