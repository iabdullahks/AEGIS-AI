import { Router } from 'express';
import { ProjectController } from '../controllers/ProjectController';

const router = Router();
const projectController = new ProjectController();

// Project CRUD endpoints
router.post('/', projectController.createProject);
router.get('/', projectController.listProjects);
router.get('/:id', projectController.getProject);
router.put('/:id', projectController.updateProject);
router.delete('/:id', projectController.deleteProject);

// Team management endpoints
router.post('/:id/team-members', projectController.addTeamMember);
router.delete('/:id/team-members/:userId', projectController.removeTeamMember);
router.get('/team-member/:userId', projectController.getProjectsByTeamMember);

// Status management endpoint
router.patch('/:id/status', projectController.updateProjectStatus);
router.patch('/bulk/status', projectController.bulkUpdateProjectStatus);

// Timeline management endpoint
router.patch('/:id/timeline', projectController.updateProjectTimeline);

// Milestone management endpoints
router.get('/:id/milestones', projectController.getProjectMilestones);
router.post('/:id/milestones', projectController.createProjectMilestone);

// Assessment management endpoints
router.get('/:id/assessments', projectController.getProjectAssessments);
router.post('/:id/assessments', projectController.createProjectAssessment);
router.get('/:id/assessments/:framework', projectController.getProjectAssessmentByFramework);
router.get('/:id/compliance-overview', projectController.getProjectComplianceOverview);

// Project progress and statistics
router.get('/:id/progress', projectController.getProjectProgress);
router.get('/:id/statistics', projectController.getProjectStatistics);

// Projects overview
router.get('/overview/summary', projectController.getProjectsOverview);

export default router;
