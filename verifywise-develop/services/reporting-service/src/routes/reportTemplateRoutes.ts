import { Router } from 'express';
import ReportTemplateController from '../controllers/ReportTemplateController';

const router = Router();
const reportTemplateController = new ReportTemplateController();

// Template CRUD operations
router.post('/', reportTemplateController.createTemplate);
router.get('/', reportTemplateController.getTemplates);
router.get('/default', reportTemplateController.getDefaultTemplate);
router.get('/:id', reportTemplateController.getTemplate);
router.put('/:id', reportTemplateController.updateTemplate);
router.delete('/:id', reportTemplateController.deleteTemplate);

// Template actions
router.post('/:id/duplicate', reportTemplateController.duplicateTemplate);
router.post('/validate', reportTemplateController.validateTemplate);

export default router;