import { Router } from 'express';
import { body, param } from 'express-validator';
import ComplianceFrameworkController from '../controllers/ComplianceFrameworkController';
import { validate } from '../middleware/validation';

const router = Router();
const frameworkController = new ComplianceFrameworkController();

// Validation rules
const createFrameworkValidation = [
  body('name').isString().trim().isLength({ min: 1, max: 255 }).withMessage('Name is required and must be between 1 and 255 characters'),
  body('code').isString().isIn(['eu_ai_act', 'iso_42001', 'nist_ai_rmf', 'iso_27001', 'gdpr', 'soc2', 'hipaa', 'other']).withMessage('Invalid framework code'),
  body('description').isString().trim().isLength({ min: 1 }).withMessage('Description is required'),
  body('version').isString().trim().isLength({ min: 1, max: 50 }).withMessage('Version is required'),
  body('requirements').isObject().withMessage('Requirements must be an object'),
  body('controls').isObject().withMessage('Controls must be an object'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('metadata').optional().isObject().withMessage('Metadata must be an object'),
];

const updateFrameworkValidation = [
  param('id').isUUID().withMessage('Framework ID must be a valid UUID'),
  body('name').optional().isString().trim().isLength({ min: 1, max: 255 }).withMessage('Name must be between 1 and 255 characters'),
  body('description').optional().isString().trim().isLength({ min: 1 }).withMessage('Description must not be empty'),
  body('version').optional().isString().trim().isLength({ min: 1, max: 50 }).withMessage('Version must not be empty'),
  body('requirements').optional().isObject().withMessage('Requirements must be an object'),
  body('controls').optional().isObject().withMessage('Controls must be an object'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('metadata').optional().isObject().withMessage('Metadata must be an object'),
];

const idValidation = [
  param('id').isUUID().withMessage('Framework ID must be a valid UUID'),
];

const createMappingValidation = [
  body('policyId').isUUID().withMessage('Policy ID must be a valid UUID'),
  body('frameworkId').isUUID().withMessage('Framework ID must be a valid UUID'),
  body('frameworkCode').isString().isIn(['eu_ai_act', 'iso_42001', 'nist_ai_rmf', 'iso_27001', 'gdpr', 'soc2', 'hipaa', 'other']).withMessage('Invalid framework code'),
  body('controls').isArray().withMessage('Controls must be an array'),
  body('requirements').isArray().withMessage('Requirements must be an array'),
  body('mappingDetails').optional().isObject().withMessage('Mapping details must be an object'),
];

const updateMappingValidation = [
  param('id').isUUID().withMessage('Mapping ID must be a valid UUID'),
  body('controls').optional().isArray().withMessage('Controls must be an array'),
  body('requirements').optional().isArray().withMessage('Requirements must be an array'),
  body('mappingDetails').optional().isObject().withMessage('Mapping details must be an object'),
];

// Framework routes
router.post('/', createFrameworkValidation, validate, frameworkController.createFramework);
router.get('/', frameworkController.getFrameworks);
router.get('/code/:code', frameworkController.getFrameworkByCode);
router.get('/:id', idValidation, validate, frameworkController.getFrameworkById);
router.put('/:id', updateFrameworkValidation, validate, frameworkController.updateFramework);
router.delete('/:id', idValidation, validate, frameworkController.deleteFramework);

// Framework actions
router.post('/:id/activate', idValidation, validate, frameworkController.activateFramework);
router.post('/:id/deactivate', idValidation, validate, frameworkController.deactivateFramework);

// Control mapping routes
router.post('/mappings', createMappingValidation, validate, frameworkController.createControlMapping);
router.get('/mappings/:id', idValidation, validate, frameworkController.getControlMappingById);
router.get('/mappings/policy/:policyId', frameworkController.getControlMappingsByPolicy);
router.get('/mappings/framework/:frameworkId', frameworkController.getControlMappingsByFramework);
router.put('/mappings/:id', updateMappingValidation, validate, frameworkController.updateControlMapping);
router.delete('/mappings/:id', idValidation, validate, frameworkController.deleteControlMapping);

export default router;
