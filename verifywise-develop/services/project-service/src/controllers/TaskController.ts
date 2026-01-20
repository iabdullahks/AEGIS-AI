import { Request, Response } from 'express';
import { TaskService, CreateTaskRequest, UpdateTaskRequest, TaskFilters } from '../services/TaskService';
import { TaskStatus, Priority } from '../types/project';
import logger from '../utils/logger';

export class TaskController {
  private taskService: TaskService;

  constructor() {
    this.taskService = new TaskService();
  }

  // Create a new task
  createTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const taskData: CreateTaskRequest = req.body;

      // Validate required fields
      if (!taskData.projectId || !taskData.title) {
        res.status(400).json({
          error: 'Project ID and title are required',
        });
        return;
      }

      // Validate due date if provided
      if (taskData.dueDate) {
        const dueDate = new Date(taskData.dueDate);
        if (isNaN(dueDate.getTime())) {
          res.status(400).json({
            error: 'Invalid due date format',
          });
          return;
        }
        taskData.dueDate = dueDate;
      }

      // Validate priority if provided
      if (taskData.priority && !Object.values(Priority).includes(taskData.priority)) {
        res.status(400).json({
          error: 'Invalid priority value',
        });
        return;
      }

      const task = await this.taskService.createTask(taskData);
      res.status(201).json(task);
    } catch (error) {
      logger.error('Error in createTask:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get task by ID
  getTaskById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      const task = await this.taskService.getTaskById(id);

      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json(task);
    } catch (error) {
      logger.error('Error in getTaskById:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Get tasks with filters
  getTasks = async (req: Request, res: Response): Promise<void> => {
    try {
      const filters: TaskFilters = {};

      // Extract filters from query parameters
      if (req.query.projectId) {
        filters.projectId = req.query.projectId as string;
      }

      if (req.query.assigneeId) {
        filters.assigneeId = req.query.assigneeId as string;
      }

      if (req.query.status) {
        const status = req.query.status as string;
        if (!Object.values(TaskStatus).includes(status as TaskStatus)) {
          res.status(400).json({ error: 'Invalid status value' });
          return;
        }
        filters.status = status as TaskStatus;
      }

      if (req.query.priority) {
        const priority = req.query.priority as string;
        if (!Object.values(Priority).includes(priority as Priority)) {
          res.status(400).json({ error: 'Invalid priority value' });
          return;
        }
        filters.priority = priority as Priority;
      }

      if (req.query.overdue === 'true') {
        filters.overdue = true;
      }

      // Ensure at least one filter is provided
      if (Object.keys(filters).length === 0) {
        res.status(400).json({ error: 'At least one filter parameter is required' });
        return;
      }

      const tasks = await this.taskService.getFilteredTasks(filters);
      res.json(tasks);
    } catch (error) {
      logger.error('Error in getTasks:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get tasks by project ID
  getTasksByProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const { projectId } = req.params;

      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }

      const tasks = await this.taskService.getTasksByProject(projectId);
      res.json(tasks);
    } catch (error) {
      logger.error('Error in getTasksByProject:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get tasks by assignee ID
  getTasksByAssignee = async (req: Request, res: Response): Promise<void> => {
    try {
      const { assigneeId } = req.params;

      if (!assigneeId) {
        res.status(400).json({ error: 'Assignee ID is required' });
        return;
      }

      const tasks = await this.taskService.getTasksByAssignee(assigneeId);
      res.json(tasks);
    } catch (error) {
      logger.error('Error in getTasksByAssignee:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Update task
  updateTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates: UpdateTaskRequest = req.body;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      // Validate status if provided
      if (updates.status && !Object.values(TaskStatus).includes(updates.status)) {
        res.status(400).json({ error: 'Invalid status value' });
        return;
      }

      // Validate priority if provided
      if (updates.priority && !Object.values(Priority).includes(updates.priority)) {
        res.status(400).json({ error: 'Invalid priority value' });
        return;
      }

      // Validate due date if provided
      if (updates.dueDate) {
        const dueDate = new Date(updates.dueDate);
        if (isNaN(dueDate.getTime())) {
          res.status(400).json({ error: 'Invalid due date format' });
          return;
        }
        updates.dueDate = dueDate;
      }

      const updatedTask = await this.taskService.updateTask(id, updates);

      if (!updatedTask) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json(updatedTask);
    } catch (error) {
      logger.error('Error in updateTask:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Delete task
  deleteTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      const deleted = await this.taskService.deleteTask(id);

      if (!deleted) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteTask:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Assign task to user
  assignTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { assigneeId } = req.body;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      if (!assigneeId) {
        res.status(400).json({ error: 'Assignee ID is required' });
        return;
      }

      const updatedTask = await this.taskService.assignTask(id, assigneeId);

      if (!updatedTask) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json(updatedTask);
    } catch (error) {
      logger.error('Error in assignTask:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Update task status
  updateTaskStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      if (!status || !Object.values(TaskStatus).includes(status)) {
        res.status(400).json({ error: 'Valid status is required' });
        return;
      }

      const updatedTask = await this.taskService.updateTaskStatus(id, status);

      if (!updatedTask) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json(updatedTask);
    } catch (error) {
      logger.error('Error in updateTaskStatus:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Update task priority
  updateTaskPriority = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { priority } = req.body;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      if (!priority || !Object.values(Priority).includes(priority)) {
        res.status(400).json({ error: 'Valid priority is required' });
        return;
      }

      const updatedTask = await this.taskService.updateTaskPriority(id, priority);

      if (!updatedTask) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json(updatedTask);
    } catch (error) {
      logger.error('Error in updateTaskPriority:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Update task due date
  updateTaskDueDate = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { dueDate } = req.body;

      if (!id) {
        res.status(400).json({ error: 'Task ID is required' });
        return;
      }

      let parsedDueDate: Date | null = null;
      if (dueDate) {
        parsedDueDate = new Date(dueDate);
        if (isNaN(parsedDueDate.getTime())) {
          res.status(400).json({ error: 'Invalid due date format' });
          return;
        }
      }

      const updatedTask = await this.taskService.updateTaskDueDate(id, parsedDueDate);

      if (!updatedTask) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json(updatedTask);
    } catch (error) {
      logger.error('Error in updateTaskDueDate:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get task statistics for a project
  getTaskStatistics = async (req: Request, res: Response): Promise<void> => {
    try {
      const { projectId } = req.params;

      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }

      const statistics = await this.taskService.getTaskStatistics(projectId);
      res.json(statistics);
    } catch (error) {
      logger.error('Error in getTaskStatistics:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get overdue tasks
  getOverdueTasks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { projectId } = req.query;

      const tasks = await this.taskService.getOverdueTasks(projectId as string);
      res.json(tasks);
    } catch (error) {
      logger.error('Error in getOverdueTasks:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };
}