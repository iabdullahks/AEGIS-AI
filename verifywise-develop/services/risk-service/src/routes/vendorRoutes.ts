import { Router } from 'express';
import { VendorController } from '../controllers/VendorController';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validation';

const router = Router();
const vendorController = new VendorController();

// Validation rules
const createVendorValidation = [
  body('name').isString().trim().isLength({ min: 1, max: 255 }),
  body('description').isString().trim().isLength({ min: 1 }),
  body('contactInfo').isObject(),
  body('contactInfo.email').optional().isEmail(),
  body('contactInfo.phone').optional().isString(),
  body('contactInfo.address').optional().isString(),
  body('contactInfo.website').optional().isURL(),
  body('contactInfo.primaryContact').optional().isString(),
  validate
];

const updateVendorValidation = [
  param('id').isUUID(),
  body('name').optional().isString().trim().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().trim().isLength({ min: 1 }),
  body('contactInfo').optional().isObject(),
  body('complianceStatus').optional().isIn(['compliant', 'non_compliant', 'partially_compliant', 'under_review', 'not_assessed']),
  validate
];

const idValidation = [
  param('id').isUUID(),
  validate
];

const addRiskValidation = [
  param('id').isUUID(),
  body('riskId').isUUID(),
  body('assessmentNotes').optional().isString(),
  validate
];

const updateRiskAssessmentValidation = [
  param('id').isUUID(),
  param('riskId').isUUID(),
  body('assessmentNotes').isString().trim().isLength({ min: 1 }),
  validate
];

const removeRiskValidation = [
  param('id').isUUID(),
  param('riskId').isUUID(),
  validate
];

// Routes
router.post('/', createVendorValidation, vendorController.createVendor);
router.get('/', vendorController.getAllVendors);
router.get('/statistics', vendorController.getVendorStatistics);
router.get('/:id', idValidation, vendorController.getVendorById);
router.put('/:id', updateVendorValidation, vendorController.updateVendor);
router.delete('/:id', idValidation, vendorController.deleteVendor);
router.get('/:id/risks', idValidation, vendorController.getVendorRisks);
router.post('/:id/risks', addRiskValidation, vendorController.addRiskToVendor);
router.put('/:id/risks/:riskId', updateRiskAssessmentValidation, vendorController.updateVendorRiskAssessment);
router.delete('/:id/risks/:riskId', removeRiskValidation, vendorController.removeRiskFromVendor);

export default router;
