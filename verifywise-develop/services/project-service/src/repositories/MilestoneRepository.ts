import { MilestoneModel } from '../models/Milestone';
import { Milestone, MilestoneStatus } from '../types/project';

export class MilestoneRepository {
  async create(milestoneData: Partial<Milestone>): Promise<Milestone> {
    const milestone = await MilestoneModel.create(milestoneData as any);
    return milestone.toJSON() as Milestone;
  }

  async findById(id: string): Promise<Milestone | null> {
    const milestone = await MilestoneModel.findByPk(id);
    return milestone ? (milestone.toJSON() as Milestone) : null;
  }

  async findByProjectId(projectId: string): Promise<Milestone[]> {
    const milestones = await MilestoneModel.findAll({
      where: { projectId },
      order: [['dueDate', 'ASC']],
    });
    return milestones.map(m => m.toJSON() as Milestone);
  }

  async update(id: string, updates: Partial<Milestone>): Promise<Milestone | null> {
    const milestone = await MilestoneModel.findByPk(id);
    
    if (!milestone) {
      return null;
    }

    await milestone.update(updates);
    return milestone.toJSON() as Milestone;
  }

  async delete(id: string): Promise<boolean> {
    const result = await MilestoneModel.destroy({
      where: { id },
    });
    
    return result > 0;
  }

  async updateStatus(id: string, status: MilestoneStatus): Promise<Milestone | null> {
    const milestone = await MilestoneModel.findByPk(id);
    
    if (!milestone) {
      return null;
    }

    await milestone.update({ status });
    return milestone.toJSON() as Milestone;
  }

  async updateCompletionPercentage(id: string, completionPercentage: number): Promise<Milestone | null> {
    const milestone = await MilestoneModel.findByPk(id);
    
    if (!milestone) {
      return null;
    }

    await milestone.update({ completionPercentage });
    return milestone.toJSON() as Milestone;
  }
}
