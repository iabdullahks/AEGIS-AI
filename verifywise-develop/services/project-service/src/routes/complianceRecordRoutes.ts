import { Router } from 'express';
import { ComplianceRecordController } from '../controllers/ComplianceRecordController';

const router = Router();
const complianceRecordController = new ComplianceRecordController();

// Compliance record CRUD operations
router.post('/', complianceRecordController.createComplianceRecord);
router.get('/', complianceRecordController.getComplianceRecords);
router.get('/:id', complianceRecordController.getComplianceRecordById);
router.put('/:id', complianceRecordController.updateComplianceRecord);
router.delete('/:id', complianceRecordController.deleteComplianceRecord);

// CE marking specific operations
router.put('/:id/ce-marking-status', complianceRecordController.updateCEMarkingStatus);
router.get('/ce-marking/:ceMarkingNumber', complianceRecordController.getCEMarkingByNumber);

// Project-specific queries
router.get('/project/:projectId', complianceRecordController.getComplianceRecordsByProject);

// Statistics and reporting
router.get('/statistics/ce-marking', complianceRecordController.getCEMarkingStatistics);
router.get('/expiring/ce-markings', complianceRecordController.getExpiringCEMarkings);

export default router;