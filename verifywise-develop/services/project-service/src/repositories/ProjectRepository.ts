import { ProjectModel } from '../models/Project';
import { Project, ProjectStatus } from '../types/project';
import { Op } from 'sequelize';

export class ProjectRepository {
  async create(projectData: Partial<Project>): Promise<Project> {
    const project = await ProjectModel.create(projectData as any);
    return project.toJSON() as Project;
  }

  async findById(id: string): Promise<Project | null> {
    const project = await ProjectModel.findByPk(id);
    return project ? (project.toJSON() as Project) : null;
  }

  async findAll(filters?: {
    ownerId?: string;
    status?: ProjectStatus;
    limit?: number;
    offset?: number;
  }): Promise<{ projects: Project[]; total: number }> {
    const where: any = {};
    
    if (filters?.ownerId) {
      where.ownerId = filters.ownerId;
    }
    
    if (filters?.status) {
      where.status = filters.status;
    }

    const { rows, count } = await ProjectModel.findAndCountAll({
      where,
      limit: filters?.limit || 50,
      offset: filters?.offset || 0,
      order: [['createdAt', 'DESC']],
    });

    return {
      projects: rows.map(row => row.toJSON() as Project),
      total: count,
    };
  }

  async update(id: string, updates: Partial<Project>): Promise<Project | null> {
    const project = await ProjectModel.findByPk(id);
    
    if (!project) {
      return null;
    }

    await project.update(updates);
    return project.toJSON() as Project;
  }

  async delete(id: string): Promise<boolean> {
    const result = await ProjectModel.destroy({
      where: { id },
    });
    
    return result > 0;
  }

  async addTeamMember(projectId: string, userId: string): Promise<Project | null> {
    const project = await ProjectModel.findByPk(projectId);
    
    if (!project) {
      return null;
    }

    const teamMembers = [...project.teamMembers];
    if (!teamMembers.includes(userId)) {
      teamMembers.push(userId);
      await project.update({ teamMembers });
    }

    return project.toJSON() as Project;
  }

  async removeTeamMember(projectId: string, userId: string): Promise<Project | null> {
    const project = await ProjectModel.findByPk(projectId);
    
    if (!project) {
      return null;
    }

    const teamMembers = project.teamMembers.filter(id => id !== userId);
    await project.update({ teamMembers });

    return project.toJSON() as Project;
  }

  async updateStatus(projectId: string, status: ProjectStatus): Promise<Project | null> {
    const project = await ProjectModel.findByPk(projectId);
    
    if (!project) {
      return null;
    }

    await project.update({ status });
    return project.toJSON() as Project;
  }

  async findByTeamMember(userId: string, filters?: {
    status?: ProjectStatus;
    limit?: number;
    offset?: number;
  }): Promise<{ projects: Project[]; total: number }> {
    const where: any = {
      teamMembers: {
        [Op.contains]: [userId],
      },
    };
    
    if (filters?.status) {
      where.status = filters.status;
    }

    const { rows, count } = await ProjectModel.findAndCountAll({
      where,
      limit: filters?.limit || 50,
      offset: filters?.offset || 0,
      order: [['createdAt', 'DESC']],
    });

    return {
      projects: rows.map(row => row.toJSON() as Project),
      total: count,
    };
  }

  async updateTimeline(projectId: string, startDate: Date, endDate?: Date): Promise<Project | null> {
    const project = await ProjectModel.findByPk(projectId);
    
    if (!project) {
      return null;
    }

    await project.update({ startDate, endDate });
    return project.toJSON() as Project;
  }
}
