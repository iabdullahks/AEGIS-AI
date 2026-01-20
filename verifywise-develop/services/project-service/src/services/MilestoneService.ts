import { MilestoneRepository } from '../repositories/MilestoneRepository';
import { ProjectRepository } from '../repositories/ProjectRepository';
import { Milestone, MilestoneStatus } from '../types/project';
import logger from '../utils/logger';

export class MilestoneService {
  private milestoneRepository: MilestoneRepository;
  private projectRepository: ProjectRepository;

  constructor() {
    this.milestoneRepository = new MilestoneRepository();
    this.projectRepository = new ProjectRepository();
  }

  async createMilestone(milestoneData: Partial<Milestone>): Promise<Milestone> {
    try {
      logger.info('Creating new milestone', { projectId: milestoneData.projectId, name: milestoneData.name });

      // Verify project exists
      const project = await this.projectRepository.findById(milestoneData.projectId!);
      if (!project) {
        throw new Error('Project not found');
      }

      // Set default values
      const milestone = await this.milestoneRepository.create({
        ...milestoneData,
        status: milestoneData.status || MilestoneStatus.UPCOMING,
        completionPercentage: milestoneData.completionPercentage || 0,
      });

      logger.info('Milestone created successfully', { milestoneId: milestone.id });
      return milestone;
    } catch (error) {
      logger.error('Failed to create milestone', { error });
      throw error;
    }
  }

  async getMilestone(id: string): Promise<Milestone | null> {
    try {
      const milestone = await this.milestoneRepository.findById(id);
      
      if (!milestone) {
        logger.warn('Milestone not found', { milestoneId: id });
      }
      
      return milestone;
    } catch (error) {
      logger.error('Failed to get milestone', { milestoneId: id, error });
      throw error;
    }
  }

  async getProjectMilestones(projectId: string): Promise<Milestone[]> {
    try {
      const milestones = await this.milestoneRepository.findByProjectId(projectId);
      return milestones;
    } catch (error) {
      logger.error('Failed to get project milestones', { projectId, error });
      throw error;
    }
  }

  async updateMilestone(id: string, updates: Partial<Milestone>): Promise<Milestone | null> {
    try {
      logger.info('Updating milestone', { milestoneId: id });

      const milestone = await this.milestoneRepository.update(id, updates);
      
      if (!milestone) {
        logger.warn('Milestone not found for update', { milestoneId: id });
        return null;
      }

      logger.info('Milestone updated successfully', { milestoneId: id });
      return milestone;
    } catch (error) {
      logger.error('Failed to update milestone', { milestoneId: id, error });
      throw error;
    }
  }

  async deleteMilestone(id: string): Promise<boolean> {
    try {
      logger.info('Deleting milestone', { milestoneId: id });

      const deleted = await this.milestoneRepository.delete(id);
      
      if (deleted) {
        logger.info('Milestone deleted successfully', { milestoneId: id });
      } else {
        logger.warn('Milestone not found for deletion', { milestoneId: id });
      }

      return deleted;
    } catch (error) {
      logger.error('Failed to delete milestone', { milestoneId: id, error });
      throw error;
    }
  }

  async updateMilestoneStatus(id: string, status: MilestoneStatus): Promise<Milestone | null> {
    try {
      logger.info('Updating milestone status', { milestoneId: id, status });

      const milestone = await this.milestoneRepository.updateStatus(id, status);
      
      if (!milestone) {
        logger.warn('Milestone not found for status update', { milestoneId: id });
        return null;
      }

      logger.info('Milestone status updated successfully', { milestoneId: id, status });
      return milestone;
    } catch (error) {
      logger.error('Failed to update milestone status', { milestoneId: id, status, error });
      throw error;
    }
  }

  async updateMilestoneProgress(id: string, completionPercentage: number): Promise<Milestone | null> {
    try {
      logger.info('Updating milestone progress', { milestoneId: id, completionPercentage });

      // Validate completion percentage
      if (completionPercentage < 0 || completionPercentage > 100) {
        throw new Error('Completion percentage must be between 0 and 100');
      }

      const milestone = await this.milestoneRepository.updateCompletionPercentage(id, completionPercentage);
      
      if (!milestone) {
        logger.warn('Milestone not found for progress update', { milestoneId: id });
        return null;
      }

      // Auto-update status based on completion
      if (completionPercentage === 100 && milestone.status !== MilestoneStatus.COMPLETED) {
        await this.milestoneRepository.updateStatus(id, MilestoneStatus.COMPLETED);
      } else if (completionPercentage > 0 && completionPercentage < 100 && milestone.status === MilestoneStatus.UPCOMING) {
        await this.milestoneRepository.updateStatus(id, MilestoneStatus.IN_PROGRESS);
      }

      logger.info('Milestone progress updated successfully', { milestoneId: id });
      return await this.milestoneRepository.findById(id);
    } catch (error) {
      logger.error('Failed to update milestone progress', { milestoneId: id, error });
      throw error;
    }
  }
}
