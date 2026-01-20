import { projectServiceClient } from '../serviceClient';
import logger from '../logger';

export interface Project {
  id: string;
  name: string;
  description: string;
  status: string;
  ownerId: string;
  teamMembers: string[];
  startDate: string;
  endDate?: string;
  complianceFrameworks: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Assessment {
  id: string;
  projectId: string;
  framework: string;
  status: string;
  completionPercentage: number;
  questions: any[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assigneeId?: string;
  status: string;
  priority: string;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMetrics {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  projectsByStatus: Record<string, number>;
  projectsByFramework: Record<string, number>;
}

export class ProjectServiceClient {
  async getProject(projectId: string): Promise<Project | null> {
    try {
      return await projectServiceClient.get<Project>(`/api/projects/${projectId}`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get project ${projectId}:`, error);
      throw new Error(`Failed to retrieve project: ${error.message}`);
    }
  }

  async getProjects(page: number = 1, limit: number = 50, filters?: {
    status?: string;
    ownerId?: string;
    framework?: string;
  }): Promise<{
    data: Project[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await projectServiceClient.get<any>('/api/projects', {
        params: { page, limit, ...filters },
        cacheTtl: 120 // Cache for 2 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get projects:', error);
      throw new Error(`Failed to retrieve projects: ${error.message}`);
    }
  }

  async getProjectsByIds(projectIds: string[]): Promise<Project[]> {
    try {
      if (projectIds.length === 0) return [];
      
      return await projectServiceClient.post<Project[]>('/api/projects/batch', {
        projectIds
      });
    } catch (error: any) {
      logger.error('Failed to get projects by IDs:', error);
      throw new Error(`Failed to retrieve projects: ${error.message}`);
    }
  }

  async getProjectAssessments(projectId: string): Promise<Assessment[]> {
    try {
      return await projectServiceClient.get<Assessment[]>(`/api/projects/${projectId}/assessments`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get assessments for project ${projectId}:`, error);
      throw new Error(`Failed to retrieve assessments: ${error.message}`);
    }
  }

  async getProjectTasks(projectId: string): Promise<Task[]> {
    try {
      return await projectServiceClient.get<Task[]>(`/api/projects/${projectId}/tasks`, {
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get tasks for project ${projectId}:`, error);
      throw new Error(`Failed to retrieve tasks: ${error.message}`);
    }
  }

  async getProjectMetrics(): Promise<ProjectMetrics> {
    try {
      return await projectServiceClient.get<ProjectMetrics>('/api/projects/metrics', {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get project metrics:', error);
      throw new Error(`Failed to retrieve project metrics: ${error.message}`);
    }
  }

  async getUserProjects(userId: string): Promise<Project[]> {
    try {
      return await projectServiceClient.get<Project[]>(`/api/users/${userId}/projects`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get projects for user ${userId}:`, error);
      throw new Error(`Failed to retrieve user projects: ${error.message}`);
    }
  }

  // Graceful fallback methods
  async getProjectSafely(projectId: string): Promise<Project | null> {
    try {
      return await this.getProject(projectId);
    } catch (error) {
      logger.warn(`Failed to get project ${projectId}, returning null:`, error);
      return null;
    }
  }

  async getProjectsSafely(projectIds: string[]): Promise<Project[]> {
    try {
      return await this.getProjectsByIds(projectIds);
    } catch (error) {
      logger.warn('Failed to get projects, returning empty array:', error);
      return [];
    }
  }

  async getProjectMetricsSafely(): Promise<ProjectMetrics> {
    try {
      return await this.getProjectMetrics();
    } catch (error) {
      logger.warn('Failed to get project metrics, returning defaults:', error);
      return {
        totalProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        projectsByStatus: {},
        projectsByFramework: {}
      };
    }
  }
}

export const projectService = new ProjectServiceClient();