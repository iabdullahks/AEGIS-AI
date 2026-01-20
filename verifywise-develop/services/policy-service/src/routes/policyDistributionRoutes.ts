import { Router } from 'express';
import { body, param, query } from 'express-validator';
import PolicyDistributionController from '../controllers/PolicyDistributionController';
import { validate } from '../middleware/validation';

const router = Router();
const distributionController = new PolicyDistributionController();

// Validation rules
const acknowledgeValidation = [
  body('policyId').isUUID().withMessage('Policy ID must be a valid UUID'),
  body('userId').isUUID().withMessage('User ID must be a valid UUID'),
  body('version').isString().matches(/^\d+\.\d+\.\d+$/).withMessage('Version must be in format X.Y.Z'),
  body('ipAddress').optional().isIP().withMessage('IP address must be valid'),
  body('userAgent').optional().isString().withMessage('User agent must be a string'),
];

const policyIdValidation = [
  param('policyId').isUUID().withMessage('Policy ID must be a valid UUID'),
];

const userIdValidation = [
  param('userId').isUUID().withMessage('User ID must be a valid UUID'),
];

const checkAcknowledgmentValidation = [
  param('policyId').isUUID().withMessage('Policy ID must be a valid UUID'),
  param('userId').isUUID().withMessage('User ID must be a valid UUID'),
  query('version').isString().matches(/^\d+\.\d+\.\d+$/).withMessage('Version must be in format X.Y.Z'),
];

const acknowledgmentIdValidation = [
  param('acknowledgmentId').isUUID().withMessage('Acknowledgment ID must be a valid UUID'),
];

// Routes
router.post('/acknowledge', acknowledgeValidation, validate, distributionController.acknowledgePolicy);
router.get('/policy/:policyId/acknowledgments', policyIdValidation, validate, distributionController.getPolicyAcknowledgments);
router.get('/user/:userId/acknowledgments', userIdValidation, validate, distributionController.getUserAcknowledgments);
router.get('/user/:userId/pending', userIdValidation, validate, distributionController.getPendingAcknowledgments);
router.get('/policy/:policyId/user/:userId/check', checkAcknowledgmentValidation, validate, distributionController.checkUserAcknowledgment);
router.get('/policy/:policyId/stats', policyIdValidation, validate, distributionController.getPolicyDistributionStats);
router.delete('/acknowledgment/:acknowledgmentId', acknowledgmentIdValidation, validate, distributionController.revokeAcknowledgment);

export default router;
