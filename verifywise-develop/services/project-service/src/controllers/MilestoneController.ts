import { Request, Response } from 'express';
import { MilestoneService } from '../services/MilestoneService';
import { MilestoneStatus } from '../types/project';
import logger from '../utils/logger';

export class MilestoneController {
  private milestoneService: MilestoneService;

  constructor() {
    this.milestoneService = new MilestoneService();
  }

  createMilestone = async (req: Request, res: Response): Promise<void> => {
    try {
      const milestoneData = req.body;
      const milestone = await this.milestoneService.createMilestone(milestoneData);
      
      res.status(201).json(milestone);
    } catch (error) {
      logger.error('Error in createMilestone controller', { error });
      res.status(500).json({ error: 'Failed to create milestone' });
    }
  };

  getMilestone = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const milestone = await this.milestoneService.getMilestone(id);
      
      if (!milestone) {
        res.status(404).json({ error: 'Milestone not found' });
        return;
      }
      
      res.status(200).json(milestone);
    } catch (error) {
      logger.error('Error in getMilestone controller', { error });
      res.status(500).json({ error: 'Failed to get milestone' });
    }
  };

  updateMilestone = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const milestone = await this.milestoneService.updateMilestone(id, updates);
      
      if (!milestone) {
        res.status(404).json({ error: 'Milestone not found' });
        return;
      }
      
      res.status(200).json(milestone);
    } catch (error) {
      logger.error('Error in updateMilestone controller', { error });
      res.status(500).json({ error: 'Failed to update milestone' });
    }
  };

  deleteMilestone = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const deleted = await this.milestoneService.deleteMilestone(id);
      
      if (!deleted) {
        res.status(404).json({ error: 'Milestone not found' });
        return;
      }
      
      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteMilestone controller', { error });
      res.status(500).json({ error: 'Failed to delete milestone' });
    }
  };

  updateMilestoneStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      if (!status || !Object.values(MilestoneStatus).includes(status)) {
        res.status(400).json({ error: 'Valid status is required' });
        return;
      }
      
      const milestone = await this.milestoneService.updateMilestoneStatus(id, status);
      
      if (!milestone) {
        res.status(404).json({ error: 'Milestone not found' });
        return;
      }
      
      res.status(200).json(milestone);
    } catch (error) {
      logger.error('Error in updateMilestoneStatus controller', { error });
      res.status(500).json({ error: 'Failed to update milestone status' });
    }
  };

  updateMilestoneProgress = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { completionPercentage } = req.body;
      
      if (completionPercentage === undefined || completionPercentage < 0 || completionPercentage > 100) {
        res.status(400).json({ error: 'Completion percentage must be between 0 and 100' });
        return;
      }
      
      const milestone = await this.milestoneService.updateMilestoneProgress(id, completionPercentage);
      
      if (!milestone) {
        res.status(404).json({ error: 'Milestone not found' });
        return;
      }
      
      res.status(200).json(milestone);
    } catch (error) {
      logger.error('Error in updateMilestoneProgress controller', { error });
      res.status(500).json({ error: 'Failed to update milestone progress' });
    }
  };
}