import { TaskRepository } from '../repositories/TaskRepository';
import { ProjectRepository } from '../repositories/ProjectRepository';
import { Task, TaskStatus, Priority } from '../types/project';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';
import { EventTypes, TaskCreatedPayload, TaskAssignedPayload, TaskCompletedPayload } from '../types/events';

export interface CreateTaskRequest {
  projectId: string;
  title: string;
  description?: string;
  assigneeId?: string;
  priority?: Priority;
  dueDate?: Date;
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  assigneeId?: string;
  status?: TaskStatus;
  priority?: Priority;
  dueDate?: Date;
}

export interface TaskFilters {
  projectId?: string;
  assigneeId?: string;
  status?: TaskStatus;
  priority?: Priority;
  overdue?: boolean;
}

export class TaskService {
  private taskRepository: TaskRepository;
  private projectRepository: ProjectRepository;

  constructor() {
    this.taskRepository = new TaskRepository();
    this.projectRepository = new ProjectRepository();
  }

  async createTask(taskData: CreateTaskRequest): Promise<Task> {
    try {
      // Verify project exists
      const project = await this.projectRepository.findById(taskData.projectId);
      if (!project) {
        throw new Error(`Project with ID ${taskData.projectId} not found`);
      }

      const task = await this.taskRepository.create({
        ...taskData,
        status: TaskStatus.TODO,
        priority: taskData.priority || Priority.MEDIUM,
      });

      // Publish task created event
      const eventPayload: TaskCreatedPayload = {
        taskId: task.id,
        projectId: task.projectId,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: task.status,
        createdBy: 'system', // In real implementation, get from request context
        createdAt: task.createdAt,
      };

      await eventPublisher.publish(EventTypes.TASK_CREATED, eventPayload);

      logger.info(`Task created: ${task.id} for project ${taskData.projectId}`);
      return task;
    } catch (error) {
      logger.error('Error creating task:', error);
      throw error;
    }
  }

  async getTaskById(id: string): Promise<Task | null> {
    try {
      return await this.taskRepository.findById(id);
    } catch (error) {
      logger.error(`Error fetching task ${id}:`, error);
      throw error;
    }
  }

  async getTasksByProject(projectId: string): Promise<Task[]> {
    try {
      // Verify project exists
      const project = await this.projectRepository.findById(projectId);
      if (!project) {
        throw new Error(`Project with ID ${projectId} not found`);
      }

      return await this.taskRepository.findByProjectId(projectId);
    } catch (error) {
      logger.error(`Error fetching tasks for project ${projectId}:`, error);
      throw error;
    }
  }

  async getTasksByAssignee(assigneeId: string): Promise<Task[]> {
    try {
      return await this.taskRepository.findByAssigneeId(assigneeId);
    } catch (error) {
      logger.error(`Error fetching tasks for assignee ${assigneeId}:`, error);
      throw error;
    }
  }

  async getFilteredTasks(filters: TaskFilters): Promise<Task[]> {
    try {
      if (filters.overdue) {
        return await this.taskRepository.findOverdueTasks(filters.projectId);
      }

      if (filters.status) {
        return await this.taskRepository.findByStatus(filters.status, filters.projectId);
      }

      if (filters.priority) {
        return await this.taskRepository.findByPriority(filters.priority, filters.projectId);
      }

      if (filters.assigneeId) {
        return await this.taskRepository.findByAssigneeId(filters.assigneeId);
      }

      if (filters.projectId) {
        return await this.taskRepository.findByProjectId(filters.projectId);
      }

      throw new Error('At least one filter must be provided');
    } catch (error) {
      logger.error('Error fetching filtered tasks:', error);
      throw error;
    }
  }

  async updateTask(id: string, updates: UpdateTaskRequest): Promise<Task | null> {
    try {
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask) {
        throw new Error(`Task with ID ${id} not found`);
      }

      const updatedTask = await this.taskRepository.update(id, updates);
      
      if (updatedTask) {
        logger.info(`Task updated: ${id}`);
      }

      return updatedTask;
    } catch (error) {
      logger.error(`Error updating task ${id}:`, error);
      throw error;
    }
  }

  async deleteTask(id: string): Promise<boolean> {
    try {
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask) {
        throw new Error(`Task with ID ${id} not found`);
      }

      const deleted = await this.taskRepository.delete(id);
      
      if (deleted) {
        logger.info(`Task deleted: ${id}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Error deleting task ${id}:`, error);
      throw error;
    }
  }

  async assignTask(id: string, assigneeId: string): Promise<Task | null> {
    try {
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask) {
        throw new Error(`Task with ID ${id} not found`);
      }

      const updatedTask = await this.taskRepository.assignTask(id, assigneeId);
      
      if (updatedTask) {
        // Publish task assigned event
        const eventPayload: TaskAssignedPayload = {
          taskId: updatedTask.id,
          projectId: updatedTask.projectId,
          title: updatedTask.title,
          assigneeId: assigneeId,
          assignedBy: 'system', // In real implementation, get from request context
          assignedAt: new Date(),
          dueDate: updatedTask.dueDate,
        };

        await eventPublisher.publish(EventTypes.TASK_ASSIGNED, eventPayload, {
          userId: assigneeId,
        });

        logger.info(`Task ${id} assigned to ${assigneeId}`);
      }

      return updatedTask;
    } catch (error) {
      logger.error(`Error assigning task ${id}:`, error);
      throw error;
    }
  }

  async updateTaskStatus(id: string, status: TaskStatus): Promise<Task | null> {
    try {
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask) {
        throw new Error(`Task with ID ${id} not found`);
      }

      const updatedTask = await this.taskRepository.updateStatus(id, status);
      
      if (updatedTask) {
        // Publish task completed event if status is completed
        if (status === TaskStatus.COMPLETED) {
          const eventPayload: TaskCompletedPayload = {
            taskId: updatedTask.id,
            projectId: updatedTask.projectId,
            title: updatedTask.title,
            assigneeId: updatedTask.assigneeId,
            completedBy: 'system', // In real implementation, get from request context
            completedAt: new Date(),
          };

          await eventPublisher.publish(EventTypes.TASK_COMPLETED, eventPayload, {
            userId: updatedTask.assigneeId,
          });
        }

        logger.info(`Task ${id} status updated to ${status}`);
      }

      return updatedTask;
    } catch (error) {
      logger.error(`Error updating task status ${id}:`, error);
      throw error;
    }
  }

  async updateTaskPriority(id: string, priority: Priority): Promise<Task | null> {
    try {
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask) {
        throw new Error(`Task with ID ${id} not found`);
      }

      const updatedTask = await this.taskRepository.updatePriority(id, priority);
      
      if (updatedTask) {
        logger.info(`Task ${id} priority updated to ${priority}`);
      }

      return updatedTask;
    } catch (error) {
      logger.error(`Error updating task priority ${id}:`, error);
      throw error;
    }
  }

  async updateTaskDueDate(id: string, dueDate: Date | null): Promise<Task | null> {
    try {
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask) {
        throw new Error(`Task with ID ${id} not found`);
      }

      const updatedTask = await this.taskRepository.updateDueDate(id, dueDate);
      
      if (updatedTask) {
        logger.info(`Task ${id} due date updated`);
      }

      return updatedTask;
    } catch (error) {
      logger.error(`Error updating task due date ${id}:`, error);
      throw error;
    }
  }

  async getTaskStatistics(projectId: string): Promise<{
    total: number;
    byStatus: Record<TaskStatus, number>;
    byPriority: Record<Priority, number>;
    overdue: number;
  }> {
    try {
      // Verify project exists
      const project = await this.projectRepository.findById(projectId);
      if (!project) {
        throw new Error(`Project with ID ${projectId} not found`);
      }

      return await this.taskRepository.getTaskStatistics(projectId);
    } catch (error) {
      logger.error(`Error fetching task statistics for project ${projectId}:`, error);
      throw error;
    }
  }

  async getOverdueTasks(projectId?: string): Promise<Task[]> {
    try {
      if (projectId) {
        // Verify project exists
        const project = await this.projectRepository.findById(projectId);
        if (!project) {
          throw new Error(`Project with ID ${projectId} not found`);
        }
      }

      return await this.taskRepository.findOverdueTasks(projectId);
    } catch (error) {
      logger.error('Error fetching overdue tasks:', error);
      throw error;
    }
  }
}