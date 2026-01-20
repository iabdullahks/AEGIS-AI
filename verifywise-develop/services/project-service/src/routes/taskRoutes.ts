import { Router } from 'express';
import { TaskController } from '../controllers/TaskController';

const router = Router();
const taskController = new TaskController();

// Task CRUD operations
router.post('/', taskController.createTask);
router.get('/', taskController.getTasks);
router.get('/:id', taskController.getTaskById);
router.put('/:id', taskController.updateTask);
router.delete('/:id', taskController.deleteTask);

// Task assignment
router.put('/:id/assign', taskController.assignTask);

// Task status management
router.put('/:id/status', taskController.updateTaskStatus);

// Task priority management
router.put('/:id/priority', taskController.updateTaskPriority);

// Task due date management
router.put('/:id/due-date', taskController.updateTaskDueDate);

// Task queries
router.get('/project/:projectId', taskController.getTasksByProject);
router.get('/assignee/:assigneeId', taskController.getTasksByAssignee);
router.get('/project/:projectId/statistics', taskController.getTaskStatistics);
router.get('/overdue', taskController.getOverdueTasks);

export default router;