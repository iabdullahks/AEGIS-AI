import { TaskModel } from '../models/Task';
import { Task, TaskStatus, Priority } from '../types/project';
import { Op } from 'sequelize';

export class TaskRepository {
  async create(taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> {
    const task = await TaskModel.create(taskData);
    return task.toJSON() as Task;
  }

  async findById(id: string): Promise<Task | null> {
    const task = await TaskModel.findByPk(id);
    return task ? (task.toJSON() as Task) : null;
  }

  async findByProjectId(projectId: string): Promise<Task[]> {
    const tasks = await TaskModel.findAll({
      where: { projectId },
      order: [['createdAt', 'DESC']],
    });
    return tasks.map(task => task.toJSON() as Task);
  }

  async findByAssigneeId(assigneeId: string): Promise<Task[]> {
    const tasks = await TaskModel.findAll({
      where: { assigneeId },
      order: [['dueDate', 'ASC'], ['priority', 'DESC']],
    });
    return tasks.map(task => task.toJSON() as Task);
  }

  async findByStatus(status: TaskStatus, projectId?: string): Promise<Task[]> {
    const whereClause: any = { status };
    if (projectId) {
      whereClause.projectId = projectId;
    }

    const tasks = await TaskModel.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
    });
    return tasks.map(task => task.toJSON() as Task);
  }

  async findByPriority(priority: Priority, projectId?: string): Promise<Task[]> {
    const whereClause: any = { priority };
    if (projectId) {
      whereClause.projectId = projectId;
    }

    const tasks = await TaskModel.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
    });
    return tasks.map(task => task.toJSON() as Task);
  }

  async findOverdueTasks(projectId?: string): Promise<Task[]> {
    const whereClause: any = {
      dueDate: {
        [Op.lt]: new Date(),
      },
      status: {
        [Op.notIn]: [TaskStatus.COMPLETED, TaskStatus.CANCELLED],
      },
    };

    if (projectId) {
      whereClause.projectId = projectId;
    }

    const tasks = await TaskModel.findAll({
      where: whereClause,
      order: [['dueDate', 'ASC']],
    });
    return tasks.map(task => task.toJSON() as Task);
  }

  async update(id: string, updates: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Task | null> {
    const [updatedRowsCount] = await TaskModel.update(updates, {
      where: { id },
    });

    if (updatedRowsCount === 0) {
      return null;
    }

    const updatedTask = await TaskModel.findByPk(id);
    return updatedTask ? (updatedTask.toJSON() as Task) : null;
  }

  async delete(id: string): Promise<boolean> {
    const deletedRowsCount = await TaskModel.destroy({
      where: { id },
    });
    return deletedRowsCount > 0;
  }

  async assignTask(id: string, assigneeId: string): Promise<Task | null> {
    return this.update(id, { assigneeId });
  }

  async updateStatus(id: string, status: TaskStatus): Promise<Task | null> {
    return this.update(id, { status });
  }

  async updatePriority(id: string, priority: Priority): Promise<Task | null> {
    return this.update(id, { priority });
  }

  async updateDueDate(id: string, dueDate: Date | null): Promise<Task | null> {
    return this.update(id, { dueDate: dueDate || undefined });
  }

  async getTaskStatistics(projectId: string): Promise<{
    total: number;
    byStatus: Record<TaskStatus, number>;
    byPriority: Record<Priority, number>;
    overdue: number;
  }> {
    const tasks = await this.findByProjectId(projectId);
    const now = new Date();

    const statistics = {
      total: tasks.length,
      byStatus: {
        [TaskStatus.TODO]: 0,
        [TaskStatus.IN_PROGRESS]: 0,
        [TaskStatus.BLOCKED]: 0,
        [TaskStatus.COMPLETED]: 0,
        [TaskStatus.CANCELLED]: 0,
      },
      byPriority: {
        [Priority.LOW]: 0,
        [Priority.MEDIUM]: 0,
        [Priority.HIGH]: 0,
        [Priority.CRITICAL]: 0,
      },
      overdue: 0,
    };

    tasks.forEach(task => {
      statistics.byStatus[task.status]++;
      statistics.byPriority[task.priority]++;
      
      if (task.dueDate && 
          task.dueDate < now && 
          task.status !== TaskStatus.COMPLETED && 
          task.status !== TaskStatus.CANCELLED) {
        statistics.overdue++;
      }
    });

    return statistics;
  }
}