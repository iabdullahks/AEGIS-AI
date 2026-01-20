import { Router } from 'express';
import { body, param, query } from 'express-validator';
import PolicyTemplateController from '../controllers/PolicyTemplateController';
import { validate } from '../middleware/validation';

const router = Router();
const templateController = new PolicyTemplateController();

// Validation rules
const createTemplateValidation = [
  body('name').isString().trim().isLength({ min: 1, max: 255 }).withMessage('Name is required and must be between 1 and 255 characters'),
  body('description').isString().trim().isLength({ min: 1 }).withMessage('Description is required'),
  body('category').isString().isIn(['data_governance', 'ai_ethics', 'security', 'privacy', 'compliance', 'risk_management', 'operational', 'other']).withMessage('Invalid category'),
  body('framework').isString().isIn(['eu_ai_act', 'iso_42001', 'nist_ai_rmf', 'iso_27001', 'gdpr', 'soc2', 'hipaa', 'other']).withMessage('Invalid framework'),
  body('content').isString().trim().isLength({ min: 1 }).withMessage('Content is required'),
  body('variables').isArray().withMessage('Variables must be an array'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
];

const updateTemplateValidation = [
  param('id').isUUID().withMessage('Template ID must be a valid UUID'),
  body('name').optional().isString().trim().isLength({ min: 1, max: 255 }).withMessage('Name must be between 1 and 255 characters'),
  body('description').optional().isString().trim().isLength({ min: 1 }).withMessage('Description must not be empty'),
  body('category').optional().isString().isIn(['data_governance', 'ai_ethics', 'security', 'privacy', 'compliance', 'risk_management', 'operational', 'other']).withMessage('Invalid category'),
  body('framework').optional().isString().isIn(['eu_ai_act', 'iso_42001', 'nist_ai_rmf', 'iso_27001', 'gdpr', 'soc2', 'hipaa', 'other']).withMessage('Invalid framework'),
  body('content').optional().isString().trim().isLength({ min: 1 }).withMessage('Content must not be empty'),
  body('variables').optional().isArray().withMessage('Variables must be an array'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
];

const idValidation = [
  param('id').isUUID().withMessage('Template ID must be a valid UUID'),
];

const substituteValidation = [
  param('id').isUUID().withMessage('Template ID must be a valid UUID'),
  body('variables').isObject().withMessage('Variables must be an object'),
];

// Routes
router.post('/', createTemplateValidation, validate, templateController.createTemplate);
router.get('/', templateController.getTemplates);
router.get('/search', templateController.searchTemplates);
router.get('/category/:category', templateController.getTemplatesByCategory);
router.get('/framework/:framework', templateController.getTemplatesByFramework);
router.get('/:id', idValidation, validate, templateController.getTemplateById);
router.put('/:id', updateTemplateValidation, validate, templateController.updateTemplate);
router.delete('/:id', idValidation, validate, templateController.deleteTemplate);

// Template actions
router.post('/:id/substitute', substituteValidation, validate, templateController.substituteVariables);
router.post('/:id/activate', idValidation, validate, templateController.activateTemplate);
router.post('/:id/deactivate', idValidation, validate, templateController.deactivateTemplate);

export default router;
