import { TaskService } from '../services/TaskService';
import { TaskRepository } from '../repositories/TaskRepository';
import { ProjectRepository } from '../repositories/ProjectRepository';
import { Task, TaskStatus, Priority, Project, ProjectStatus, ComplianceFramework } from '../types/project';

// Mock the repositories
jest.mock('../repositories/TaskRepository');
jest.mock('../repositories/ProjectRepository');
jest.mock('../utils/logger');

const MockedTaskRepository = TaskRepository as jest.MockedClass<typeof TaskRepository>;
const MockedProjectRepository = ProjectRepository as jest.MockedClass<typeof ProjectRepository>;

describe('TaskService', () => {
  let taskService: TaskService;
  let mockTaskRepository: jest.Mocked<TaskRepository>;
  let mockProjectRepository: jest.Mocked<ProjectRepository>;

  const mockProject: Project = {
    id: 'project-1',
    name: 'Test Project',
    description: 'Test project description',
    status: ProjectStatus.ACTIVE,
    ownerId: 'user-1',
    teamMembers: ['user-1', 'user-2'],
    startDate: new Date('2024-01-01'),
    complianceFrameworks: [ComplianceFramework.EU_AI_ACT],
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
  };

  const mockTask: Task = {
    id: 'task-1',
    projectId: 'project-1',
    title: 'Test Task',
    description: 'Test task description',
    assigneeId: 'user-2',
    status: TaskStatus.TODO,
    priority: Priority.MEDIUM,
    dueDate: new Date('2024-02-01'),
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockTaskRepository = new MockedTaskRepository() as jest.Mocked<TaskRepository>;
    mockProjectRepository = new MockedProjectRepository() as jest.Mocked<ProjectRepository>;
    
    taskService = new TaskService();
    (taskService as any).taskRepository = mockTaskRepository;
    (taskService as any).projectRepository = mockProjectRepository;
  });

  describe('createTask', () => {
    it('should create a task successfully', async () => {
      mockProjectRepository.findById.mockResolvedValue(mockProject);
      mockTaskRepository.create.mockResolvedValue(mockTask);

      const taskData = {
        projectId: 'project-1',
        title: 'Test Task',
        description: 'Test task description',
        assigneeId: 'user-2',
        priority: Priority.MEDIUM,
        dueDate: new Date('2024-02-01'),
      };

      const result = await taskService.createTask(taskData);

      expect(mockProjectRepository.findById).toHaveBeenCalledWith('project-1');
      expect(mockTaskRepository.create).toHaveBeenCalledWith({
        ...taskData,
        status: TaskStatus.TODO,
      });
      expect(result).toEqual(mockTask);
    });

    it('should throw error if project does not exist', async () => {
      mockProjectRepository.findById.mockResolvedValue(null);

      const taskData = {
        projectId: 'nonexistent-project',
        title: 'Test Task',
      };

      await expect(taskService.createTask(taskData)).rejects.toThrow(
        'Project with ID nonexistent-project not found'
      );
    });

    it('should set default priority if not provided', async () => {
      mockProjectRepository.findById.mockResolvedValue(mockProject);
      mockTaskRepository.create.mockResolvedValue({
        ...mockTask,
        priority: Priority.MEDIUM,
      });

      const taskData = {
        projectId: 'project-1',
        title: 'Test Task',
      };

      await taskService.createTask(taskData);

      expect(mockTaskRepository.create).toHaveBeenCalledWith({
        ...taskData,
        status: TaskStatus.TODO,
        priority: Priority.MEDIUM,
      });
    });
  });

  describe('getTaskById', () => {
    it('should return task if found', async () => {
      mockTaskRepository.findById.mockResolvedValue(mockTask);

      const result = await taskService.getTaskById('task-1');

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(result).toEqual(mockTask);
    });

    it('should return null if task not found', async () => {
      mockTaskRepository.findById.mockResolvedValue(null);

      const result = await taskService.getTaskById('nonexistent-task');

      expect(result).toBeNull();
    });
  });

  describe('getTasksByProject', () => {
    it('should return tasks for valid project', async () => {
      mockProjectRepository.findById.mockResolvedValue(mockProject);
      mockTaskRepository.findByProjectId.mockResolvedValue([mockTask]);

      const result = await taskService.getTasksByProject('project-1');

      expect(mockProjectRepository.findById).toHaveBeenCalledWith('project-1');
      expect(mockTaskRepository.findByProjectId).toHaveBeenCalledWith('project-1');
      expect(result).toEqual([mockTask]);
    });

    it('should throw error if project does not exist', async () => {
      mockProjectRepository.findById.mockResolvedValue(null);

      await expect(taskService.getTasksByProject('nonexistent-project')).rejects.toThrow(
        'Project with ID nonexistent-project not found'
      );
    });
  });

  describe('getTasksByAssignee', () => {
    it('should return tasks for assignee', async () => {
      mockTaskRepository.findByAssigneeId.mockResolvedValue([mockTask]);

      const result = await taskService.getTasksByAssignee('user-2');

      expect(mockTaskRepository.findByAssigneeId).toHaveBeenCalledWith('user-2');
      expect(result).toEqual([mockTask]);
    });
  });

  describe('updateTask', () => {
    it('should update task successfully', async () => {
      const updatedTask = { ...mockTask, title: 'Updated Task' };
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.update.mockResolvedValue(updatedTask);

      const updates = { title: 'Updated Task' };
      const result = await taskService.updateTask('task-1', updates);

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(mockTaskRepository.update).toHaveBeenCalledWith('task-1', updates);
      expect(result).toEqual(updatedTask);
    });

    it('should throw error if task does not exist', async () => {
      mockTaskRepository.findById.mockResolvedValue(null);

      await expect(taskService.updateTask('nonexistent-task', {})).rejects.toThrow(
        'Task with ID nonexistent-task not found'
      );
    });
  });

  describe('deleteTask', () => {
    it('should delete task successfully', async () => {
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.delete.mockResolvedValue(true);

      const result = await taskService.deleteTask('task-1');

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(mockTaskRepository.delete).toHaveBeenCalledWith('task-1');
      expect(result).toBe(true);
    });

    it('should throw error if task does not exist', async () => {
      mockTaskRepository.findById.mockResolvedValue(null);

      await expect(taskService.deleteTask('nonexistent-task')).rejects.toThrow(
        'Task with ID nonexistent-task not found'
      );
    });
  });

  describe('assignTask', () => {
    it('should assign task successfully', async () => {
      const assignedTask = { ...mockTask, assigneeId: 'user-3' };
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.assignTask.mockResolvedValue(assignedTask);

      const result = await taskService.assignTask('task-1', 'user-3');

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(mockTaskRepository.assignTask).toHaveBeenCalledWith('task-1', 'user-3');
      expect(result).toEqual(assignedTask);
    });

    it('should throw error if task does not exist', async () => {
      mockTaskRepository.findById.mockResolvedValue(null);

      await expect(taskService.assignTask('nonexistent-task', 'user-3')).rejects.toThrow(
        'Task with ID nonexistent-task not found'
      );
    });
  });

  describe('updateTaskStatus', () => {
    it('should update task status successfully', async () => {
      const updatedTask = { ...mockTask, status: TaskStatus.IN_PROGRESS };
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.updateStatus.mockResolvedValue(updatedTask);

      const result = await taskService.updateTaskStatus('task-1', TaskStatus.IN_PROGRESS);

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(mockTaskRepository.updateStatus).toHaveBeenCalledWith('task-1', TaskStatus.IN_PROGRESS);
      expect(result).toEqual(updatedTask);
    });
  });

  describe('updateTaskPriority', () => {
    it('should update task priority successfully', async () => {
      const updatedTask = { ...mockTask, priority: Priority.HIGH };
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.updatePriority.mockResolvedValue(updatedTask);

      const result = await taskService.updateTaskPriority('task-1', Priority.HIGH);

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(mockTaskRepository.updatePriority).toHaveBeenCalledWith('task-1', Priority.HIGH);
      expect(result).toEqual(updatedTask);
    });
  });

  describe('updateTaskDueDate', () => {
    it('should update task due date successfully', async () => {
      const newDueDate = new Date('2024-03-01');
      const updatedTask = { ...mockTask, dueDate: newDueDate };
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.updateDueDate.mockResolvedValue(updatedTask);

      const result = await taskService.updateTaskDueDate('task-1', newDueDate);

      expect(mockTaskRepository.findById).toHaveBeenCalledWith('task-1');
      expect(mockTaskRepository.updateDueDate).toHaveBeenCalledWith('task-1', newDueDate);
      expect(result).toEqual(updatedTask);
    });

    it('should handle null due date', async () => {
      const updatedTask = { ...mockTask, dueDate: undefined };
      mockTaskRepository.findById.mockResolvedValue(mockTask);
      mockTaskRepository.updateDueDate.mockResolvedValue(updatedTask);

      const result = await taskService.updateTaskDueDate('task-1', null);

      expect(mockTaskRepository.updateDueDate).toHaveBeenCalledWith('task-1', null);
      expect(result).toEqual(updatedTask);
    });
  });

  describe('getTaskStatistics', () => {
    it('should return task statistics for valid project', async () => {
      const mockStatistics = {
        total: 5,
        byStatus: {
          [TaskStatus.TODO]: 2,
          [TaskStatus.IN_PROGRESS]: 1,
          [TaskStatus.BLOCKED]: 0,
          [TaskStatus.COMPLETED]: 2,
          [TaskStatus.CANCELLED]: 0,
        },
        byPriority: {
          [Priority.LOW]: 1,
          [Priority.MEDIUM]: 2,
          [Priority.HIGH]: 1,
          [Priority.CRITICAL]: 1,
        },
        overdue: 1,
      };

      mockProjectRepository.findById.mockResolvedValue(mockProject);
      mockTaskRepository.getTaskStatistics.mockResolvedValue(mockStatistics);

      const result = await taskService.getTaskStatistics('project-1');

      expect(mockProjectRepository.findById).toHaveBeenCalledWith('project-1');
      expect(mockTaskRepository.getTaskStatistics).toHaveBeenCalledWith('project-1');
      expect(result).toEqual(mockStatistics);
    });

    it('should throw error if project does not exist', async () => {
      mockProjectRepository.findById.mockResolvedValue(null);

      await expect(taskService.getTaskStatistics('nonexistent-project')).rejects.toThrow(
        'Project with ID nonexistent-project not found'
      );
    });
  });

  describe('getOverdueTasks', () => {
    it('should return overdue tasks for all projects', async () => {
      const overdueTasks = [{ ...mockTask, dueDate: new Date('2024-01-01') }];
      mockTaskRepository.findOverdueTasks.mockResolvedValue(overdueTasks);

      const result = await taskService.getOverdueTasks();

      expect(mockTaskRepository.findOverdueTasks).toHaveBeenCalledWith(undefined);
      expect(result).toEqual(overdueTasks);
    });

    it('should return overdue tasks for specific project', async () => {
      const overdueTasks = [{ ...mockTask, dueDate: new Date('2024-01-01') }];
      mockProjectRepository.findById.mockResolvedValue(mockProject);
      mockTaskRepository.findOverdueTasks.mockResolvedValue(overdueTasks);

      const result = await taskService.getOverdueTasks('project-1');

      expect(mockProjectRepository.findById).toHaveBeenCalledWith('project-1');
      expect(mockTaskRepository.findOverdueTasks).toHaveBeenCalledWith('project-1');
      expect(result).toEqual(overdueTasks);
    });

    it('should throw error if project does not exist', async () => {
      mockProjectRepository.findById.mockResolvedValue(null);

      await expect(taskService.getOverdueTasks('nonexistent-project')).rejects.toThrow(
        'Project with ID nonexistent-project not found'
      );
    });
  });

  describe('getFilteredTasks', () => {
    it('should return overdue tasks when overdue filter is true', async () => {
      const overdueTasks = [{ ...mockTask, dueDate: new Date('2024-01-01') }];
      mockTaskRepository.findOverdueTasks.mockResolvedValue(overdueTasks);

      const result = await taskService.getFilteredTasks({ overdue: true });

      expect(mockTaskRepository.findOverdueTasks).toHaveBeenCalledWith(undefined);
      expect(result).toEqual(overdueTasks);
    });

    it('should return tasks by status', async () => {
      mockTaskRepository.findByStatus.mockResolvedValue([mockTask]);

      const result = await taskService.getFilteredTasks({ status: TaskStatus.TODO });

      expect(mockTaskRepository.findByStatus).toHaveBeenCalledWith(TaskStatus.TODO, undefined);
      expect(result).toEqual([mockTask]);
    });

    it('should return tasks by priority', async () => {
      mockTaskRepository.findByPriority.mockResolvedValue([mockTask]);

      const result = await taskService.getFilteredTasks({ priority: Priority.HIGH });

      expect(mockTaskRepository.findByPriority).toHaveBeenCalledWith(Priority.HIGH, undefined);
      expect(result).toEqual([mockTask]);
    });

    it('should return tasks by assignee', async () => {
      mockTaskRepository.findByAssigneeId.mockResolvedValue([mockTask]);

      const result = await taskService.getFilteredTasks({ assigneeId: 'user-2' });

      expect(mockTaskRepository.findByAssigneeId).toHaveBeenCalledWith('user-2');
      expect(result).toEqual([mockTask]);
    });

    it('should return tasks by project', async () => {
      mockTaskRepository.findByProjectId.mockResolvedValue([mockTask]);

      const result = await taskService.getFilteredTasks({ projectId: 'project-1' });

      expect(mockTaskRepository.findByProjectId).toHaveBeenCalledWith('project-1');
      expect(result).toEqual([mockTask]);
    });

    it('should throw error if no filters provided', async () => {
      await expect(taskService.getFilteredTasks({})).rejects.toThrow(
        'At least one filter must be provided'
      );
    });
  });
});