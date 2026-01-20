import { ProjectRepository } from '../repositories/ProjectRepository';
import { MilestoneRepository } from '../repositories/MilestoneRepository';
import { Project, ProjectStatus } from '../types/project';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';
import { trackProjectCreated, trackProjectUpdated, trackProjectDeleted } from '../utils/metrics';
import { withTracing } from '../utils/tracing';
import { EventTypes, ProjectCreatedPayload, ProjectUpdatedPayload, ProjectDeletedPayload } from '../types/events';

export class ProjectService {
  private projectRepository: ProjectRepository;
  private milestoneRepository: MilestoneRepository;

  constructor() {
    this.projectRepository = new ProjectRepository();
    this.milestoneRepository = new MilestoneRepository();
  }

  async createProject(projectData: Partial<Project>): Promise<Project> {
    return withTracing('ProjectService.createProject', async () => {
      try {
        logger.info('Creating new project', { name: projectData.name });

        // Set default values
        const project = await this.projectRepository.create({
          ...projectData,
          status: projectData.status || ProjectStatus.DRAFT,
          teamMembers: projectData.teamMembers || [],
          complianceFrameworks: projectData.complianceFrameworks || [],
          startDate: projectData.startDate || new Date(),
        });

        // Track metrics
        trackProjectCreated();

        // Publish project created event
        const eventPayload: ProjectCreatedPayload = {
          projectId: project.id,
          name: project.name,
          description: project.description,
          ownerId: project.ownerId,
          createdAt: project.createdAt,
        };

        await eventPublisher.publish(EventTypes.PROJECT_CREATED, eventPayload, {
          userId: project.ownerId,
        });

        logger.info('Project created successfully', { projectId: project.id });
        return project;
      } catch (error) {
        logger.error('Failed to create project', { error });
        throw error;
      }
    });
  }

  async getProject(id: string): Promise<Project | null> {
    try {
      const project = await this.projectRepository.findById(id);
      
      if (!project) {
        logger.warn('Project not found', { projectId: id });
      }
      
      return project;
    } catch (error) {
      logger.error('Failed to get project', { projectId: id, error });
      throw error;
    }
  }

  async listProjects(filters?: {
    ownerId?: string;
    status?: ProjectStatus;
    page?: number;
    limit?: number;
  }): Promise<{ projects: Project[]; total: number; page: number; totalPages: number }> {
    try {
      const page = filters?.page || 1;
      const limit = filters?.limit || 50;
      const offset = (page - 1) * limit;

      const { projects, total } = await this.projectRepository.findAll({
        ownerId: filters?.ownerId,
        status: filters?.status,
        limit,
        offset,
      });

      return {
        projects,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      logger.error('Failed to list projects', { error });
      throw error;
    }
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project | null> {
    return withTracing('ProjectService.updateProject', async () => {
      try {
        logger.info('Updating project', { projectId: id });

        const originalProject = await this.projectRepository.findById(id);
        if (!originalProject) {
          logger.warn('Project not found for update', { projectId: id });
          return null;
        }

        const project = await this.projectRepository.update(id, updates);
        
        if (!project) {
          logger.warn('Project not found for update', { projectId: id });
          return null;
        }

        // Track metrics
        trackProjectUpdated();

        // Publish project updated event
        const eventPayload: ProjectUpdatedPayload = {
          projectId: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
          changes: updates,
          updatedBy: updates.ownerId || originalProject.ownerId, // In real implementation, get from request context
          updatedAt: project.updatedAt,
        };

        await eventPublisher.publish(EventTypes.PROJECT_UPDATED, eventPayload, {
          userId: updates.ownerId || originalProject.ownerId,
        });

        logger.info('Project updated successfully', { projectId: id });
        return project;
      } catch (error) {
        logger.error('Failed to update project', { projectId: id, error });
        throw error;
      }
    });
  }

  async deleteProject(id: string): Promise<boolean> {
    return withTracing('ProjectService.deleteProject', async () => {
      try {
        logger.info('Deleting project', { projectId: id });

        const project = await this.projectRepository.findById(id);
        if (!project) {
          logger.warn('Project not found for deletion', { projectId: id });
          return false;
        }

        const deleted = await this.projectRepository.delete(id);
        
        if (deleted) {
          // Track metrics
          trackProjectDeleted();

          // Publish project deleted event
          const eventPayload: ProjectDeletedPayload = {
            projectId: project.id,
            name: project.name,
            deletedBy: project.ownerId, // In real implementation, get from request context
            deletedAt: new Date(),
          };

          await eventPublisher.publish(EventTypes.PROJECT_DELETED, eventPayload, {
            userId: project.ownerId,
          });

          logger.info('Project deleted successfully', { projectId: id });
        } else {
          logger.warn('Project not found for deletion', { projectId: id });
        }

        return deleted;
      } catch (error) {
        logger.error('Failed to delete project', { projectId: id, error });
        throw error;
      }
    });
  }

  async addTeamMember(projectId: string, userId: string): Promise<Project | null> {
    try {
      logger.info('Adding team member to project', { projectId, userId });

      const project = await this.projectRepository.addTeamMember(projectId, userId);
      
      if (!project) {
        logger.warn('Project not found for adding team member', { projectId });
        return null;
      }

      logger.info('Team member added successfully', { projectId, userId });
      return project;
    } catch (error) {
      logger.error('Failed to add team member', { projectId, userId, error });
      throw error;
    }
  }

  async removeTeamMember(projectId: string, userId: string): Promise<Project | null> {
    try {
      logger.info('Removing team member from project', { projectId, userId });

      const project = await this.projectRepository.removeTeamMember(projectId, userId);
      
      if (!project) {
        logger.warn('Project not found for removing team member', { projectId });
        return null;
      }

      logger.info('Team member removed successfully', { projectId, userId });
      return project;
    } catch (error) {
      logger.error('Failed to remove team member', { projectId, userId, error });
      throw error;
    }
  }

  async updateProjectStatus(projectId: string, status: ProjectStatus): Promise<Project | null> {
    try {
      logger.info('Updating project status', { projectId, status });

      const project = await this.projectRepository.updateStatus(projectId, status);
      
      if (!project) {
        logger.warn('Project not found for status update', { projectId });
        return null;
      }

      logger.info('Project status updated successfully', { projectId, status });
      return project;
    } catch (error) {
      logger.error('Failed to update project status', { projectId, status, error });
      throw error;
    }
  }

  async getProjectsByTeamMember(userId: string, filters?: {
    status?: ProjectStatus;
    page?: number;
    limit?: number;
  }): Promise<{ projects: Project[]; total: number; page: number; totalPages: number }> {
    try {
      const page = filters?.page || 1;
      const limit = filters?.limit || 50;
      const offset = (page - 1) * limit;

      const { projects, total } = await this.projectRepository.findByTeamMember(userId, {
        status: filters?.status,
        limit,
        offset,
      });

      return {
        projects,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      logger.error('Failed to get projects by team member', { userId, error });
      throw error;
    }
  }

  async updateProjectTimeline(projectId: string, startDate: Date, endDate?: Date): Promise<Project | null> {
    try {
      logger.info('Updating project timeline', { projectId, startDate, endDate });

      const project = await this.projectRepository.updateTimeline(projectId, startDate, endDate);
      
      if (!project) {
        logger.warn('Project not found for timeline update', { projectId });
        return null;
      }

      logger.info('Project timeline updated successfully', { projectId });
      return project;
    } catch (error) {
      logger.error('Failed to update project timeline', { projectId, error });
      throw error;
    }
  }

  async getProjectStatistics(projectId: string): Promise<{
    totalTeamMembers: number;
    totalMilestones: number;
    completedMilestones: number;
    overdueMilestones: number;
    projectProgress: number;
    daysRemaining?: number;
  } | null> {
    try {
      const project = await this.projectRepository.findById(projectId);
      if (!project) {
        return null;
      }

      const milestones = await this.milestoneRepository.findByProjectId(projectId);
      const now = new Date();
      
      const totalMilestones = milestones.length;
      const completedMilestones = milestones.filter(m => m.completionPercentage === 100).length;
      const overdueMilestones = milestones.filter(m => 
        m.dueDate < now && m.completionPercentage < 100
      ).length;
      
      const projectProgress = totalMilestones > 0 
        ? Math.round(milestones.reduce((sum, m) => sum + m.completionPercentage, 0) / totalMilestones)
        : 0;

      const daysRemaining = project.endDate 
        ? Math.ceil((project.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : undefined;

      return {
        totalTeamMembers: project.teamMembers.length,
        totalMilestones,
        completedMilestones,
        overdueMilestones,
        projectProgress,
        daysRemaining
      };
    } catch (error) {
      logger.error('Failed to get project statistics', { projectId, error });
      throw error;
    }
  }

  async getProjectsOverview(filters?: {
    ownerId?: string;
    status?: ProjectStatus;
  }): Promise<{
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    overdueProjects: number;
    projectsByStatus: Record<ProjectStatus, number>;
  }> {
    try {
      const { projects } = await this.projectRepository.findAll(filters);
      const now = new Date();

      const totalProjects = projects.length;
      const activeProjects = projects.filter(p => p.status === ProjectStatus.ACTIVE).length;
      const completedProjects = projects.filter(p => p.status === ProjectStatus.COMPLETED).length;
      const overdueProjects = projects.filter(p => 
        p.endDate && p.endDate < now && p.status !== ProjectStatus.COMPLETED
      ).length;

      const projectsByStatus = Object.values(ProjectStatus).reduce((acc, status) => {
        acc[status] = projects.filter(p => p.status === status).length;
        return acc;
      }, {} as Record<ProjectStatus, number>);

      return {
        totalProjects,
        activeProjects,
        completedProjects,
        overdueProjects,
        projectsByStatus
      };
    } catch (error) {
      logger.error('Failed to get projects overview', { error });
      throw error;
    }
  }

  async validateTeamMemberAccess(projectId: string, userId: string): Promise<boolean> {
    try {
      const project = await this.projectRepository.findById(projectId);
      if (!project) {
        return false;
      }

      return project.ownerId === userId || project.teamMembers.includes(userId);
    } catch (error) {
      logger.error('Failed to validate team member access', { projectId, userId, error });
      throw error;
    }
  }

  async bulkUpdateProjectStatus(projectIds: string[], status: ProjectStatus): Promise<{
    updated: string[];
    failed: string[];
  }> {
    try {
      logger.info('Bulk updating project status', { projectIds, status });

      const updated: string[] = [];
      const failed: string[] = [];

      for (const projectId of projectIds) {
        try {
          const project = await this.projectRepository.updateStatus(projectId, status);
          if (project) {
            updated.push(projectId);
          } else {
            failed.push(projectId);
          }
        } catch (error) {
          logger.error('Failed to update project status in bulk', { projectId, error });
          failed.push(projectId);
        }
      }

      logger.info('Bulk project status update completed', { updated: updated.length, failed: failed.length });
      return { updated, failed };
    } catch (error) {
      logger.error('Failed to bulk update project status', { error });
      throw error;
    }
  }
}
