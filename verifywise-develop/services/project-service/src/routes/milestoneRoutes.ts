import { Router } from 'express';
import { MilestoneController } from '../controllers/MilestoneController';

const router = Router();
const milestoneController = new MilestoneController();

// Milestone CRUD endpoints
router.post('/', milestoneController.createMilestone);
router.get('/:id', milestoneController.getMilestone);
router.put('/:id', milestoneController.updateMilestone);
router.delete('/:id', milestoneController.deleteMilestone);

// Milestone status management
router.patch('/:id/status', milestoneController.updateMilestoneStatus);
router.patch('/:id/progress', milestoneController.updateMilestoneProgress);

export default router;