import { Router } from 'express';
import { AssessmentController } from '../controllers/AssessmentController';

const router = Router();
const assessmentController = new AssessmentController();

// Assessment CRUD endpoints
router.post('/', assessmentController.createAssessment);
router.get('/:id', assessmentController.getAssessment);
router.put('/:id', assessmentController.updateAssessment);
router.delete('/:id', assessmentController.deleteAssessment);

// Assessment status management
router.patch('/:id/status', assessmentController.updateAssessmentStatus);

// Question management endpoints
router.put('/:id/questions/:questionId/answer', assessmentController.answerQuestion);
router.post('/:id/questions/:questionId/ai-answer', assessmentController.generateAIAnswer);
router.post('/:id/questions/bulk-answer', assessmentController.bulkAnswerQuestions);

// Assessment progress and analytics
router.get('/:id/progress', assessmentController.getAssessmentProgress);

// Framework support endpoints
router.get('/frameworks/supported', assessmentController.getSupportedFrameworks);
router.get('/frameworks/:framework/questions', assessmentController.getFrameworkQuestions);

// Project-specific assessment endpoints
router.get('/project/:projectId', assessmentController.getProjectAssessments);

export default router;