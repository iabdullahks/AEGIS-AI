import { Router } from 'express';
import { body, param, query } from 'express-validator';
import PolicyController from '../controllers/PolicyController';
import { validate } from '../middleware/validation';

const router = Router();
const policyController = new PolicyController();

// Validation rules
const createPolicyValidation = [
  body('title').isString().trim().isLength({ min: 1, max: 255 }).withMessage('Title is required and must be between 1 and 255 characters'),
  body('description').isString().trim().isLength({ min: 1 }).withMessage('Description is required'),
  body('content').isString().trim().isLength({ min: 1 }).withMessage('Content is required'),
  body('category').isString().isIn(['data_governance', 'ai_ethics', 'security', 'privacy', 'compliance', 'risk_management', 'operational', 'other']).withMessage('Invalid category'),
  body('ownerId').isUUID().withMessage('Owner ID must be a valid UUID'),
  body('effectiveDate').optional().isISO8601().withMessage('Effective date must be a valid date'),
  body('expiryDate').optional().isISO8601().withMessage('Expiry date must be a valid date'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
  body('metadata').optional().isObject().withMessage('Metadata must be an object'),
];

const updatePolicyValidation = [
  param('id').isUUID().withMessage('Policy ID must be a valid UUID'),
  body('title').optional().isString().trim().isLength({ min: 1, max: 255 }).withMessage('Title must be between 1 and 255 characters'),
  body('description').optional().isString().trim().isLength({ min: 1 }).withMessage('Description must not be empty'),
  body('content').optional().isString().trim().isLength({ min: 1 }).withMessage('Content must not be empty'),
  body('category').optional().isString().isIn(['data_governance', 'ai_ethics', 'security', 'privacy', 'compliance', 'risk_management', 'operational', 'other']).withMessage('Invalid category'),
  body('status').optional().isString().isIn(['draft', 'pending_approval', 'approved', 'published', 'archived', 'rejected']).withMessage('Invalid status'),
  body('effectiveDate').optional().isISO8601().withMessage('Effective date must be a valid date'),
  body('expiryDate').optional().isISO8601().withMessage('Expiry date must be a valid date'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
  body('metadata').optional().isObject().withMessage('Metadata must be an object'),
];

const idValidation = [
  param('id').isUUID().withMessage('Policy ID must be a valid UUID'),
];

const approveValidation = [
  param('id').isUUID().withMessage('Policy ID must be a valid UUID'),
  body('approvedBy').isUUID().withMessage('Approved by must be a valid UUID'),
];

const versionValidation = [
  param('id').isUUID().withMessage('Policy ID must be a valid UUID'),
  param('version').isString().matches(/^\d+\.\d+\.\d+$/).withMessage('Version must be in format X.Y.Z'),
];

// Routes
router.post('/', createPolicyValidation, validate, policyController.createPolicy);
router.get('/', policyController.getPolicies);
router.get('/:id', idValidation, validate, policyController.getPolicyById);
router.put('/:id', updatePolicyValidation, validate, policyController.updatePolicy);
router.delete('/:id', idValidation, validate, policyController.deletePolicy);

// Policy workflow routes
router.post('/:id/submit', idValidation, validate, policyController.submitForApproval);
router.post('/:id/approve', approveValidation, validate, policyController.approvePolicy);
router.post('/:id/reject', idValidation, validate, policyController.rejectPolicy);
router.post('/:id/publish', idValidation, validate, policyController.publishPolicy);
router.post('/:id/archive', idValidation, validate, policyController.archivePolicy);

// Version routes
router.get('/:id/versions', idValidation, validate, policyController.getPolicyVersions);
router.get('/:id/versions/:version', versionValidation, validate, policyController.getPolicyVersion);

export default router;
