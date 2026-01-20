import { Request, Response } from 'express';
import { RiskMitigationService } from '../services/RiskMitigationService';
import { MitigationStatus } from '../types/risk';
import logger from '../utils/logger';

export class RiskMitigationController {
  private mitigationService: RiskMitigationService;

  constructor() {
    this.mitigationService = new RiskMitigationService();
  }

  createMitigation = async (req: Request, res: Response): Promise<void> => {
    try {
      const { riskId, strategy, assignedTo, notes } = req.body;

      const mitigation = await this.mitigationService.createMitigation({
        riskId,
        strategy,
        assignedTo,
        notes
      });

      res.status(201).json(mitigation);
    } catch (error) {
      logger.error('Error in createMitigation controller:', error);
      res.status(500).json({
        error: 'Failed to create mitigation',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getMitigationById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const mitigation = await this.mitigationService.getMitigationById(id);

      if (!mitigation) {
        res.status(404).json({ error: 'Mitigation not found' });
        return;
      }

      res.json(mitigation);
    } catch (error) {
      logger.error('Error in getMitigationById controller:', error);
      res.status(500).json({
        error: 'Failed to fetch mitigation',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getAllMitigations = async (req: Request, res: Response): Promise<void> => {
    try {
      const { riskId, status, assignedTo } = req.query;

      const filters: any = {};
      if (riskId) filters.riskId = riskId as string;
      if (status) filters.status = status as MitigationStatus;
      if (assignedTo) filters.assignedTo = assignedTo as string;

      const mitigations = await this.mitigationService.getAllMitigations(filters);

      res.json({
        data: mitigations,
        count: mitigations.length
      });
    } catch (error) {
      logger.error('Error in getAllMitigations controller:', error);
      res.status(500).json({
        error: 'Failed to fetch mitigations',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getMitigationsByRisk = async (req: Request, res: Response): Promise<void> => {
    try {
      const { riskId } = req.params;
      const mitigations = await this.mitigationService.getMitigationsByRisk(riskId);

      res.json({
        data: mitigations,
        count: mitigations.length
      });
    } catch (error) {
      logger.error('Error in getMitigationsByRisk controller:', error);
      res.status(500).json({
        error: 'Failed to fetch mitigations',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getMitigationsByAssignee = async (req: Request, res: Response): Promise<void> => {
    try {
      const { assigneeId } = req.params;
      const mitigations = await this.mitigationService.getMitigationsByAssignee(assigneeId);

      res.json({
        data: mitigations,
        count: mitigations.length
      });
    } catch (error) {
      logger.error('Error in getMitigationsByAssignee controller:', error);
      res.status(500).json({
        error: 'Failed to fetch mitigations',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  updateMitigation = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const mitigation = await this.mitigationService.updateMitigation(id, updates);

      if (!mitigation) {
        res.status(404).json({ error: 'Mitigation not found' });
        return;
      }

      res.json(mitigation);
    } catch (error) {
      logger.error('Error in updateMitigation controller:', error);
      res.status(500).json({
        error: 'Failed to update mitigation',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  deleteMitigation = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const deleted = await this.mitigationService.deleteMitigation(id);

      if (!deleted) {
        res.status(404).json({ error: 'Mitigation not found' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteMitigation controller:', error);
      res.status(500).json({
        error: 'Failed to delete mitigation',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getMitigationStatistics = async (req: Request, res: Response): Promise<void> => {
    try {
      const { riskId, assignedTo } = req.query;

      const filters: any = {};
      if (riskId) filters.riskId = riskId as string;
      if (assignedTo) filters.assignedTo = assignedTo as string;

      const statistics = await this.mitigationService.getMitigationStatistics(filters);

      res.json(statistics);
    } catch (error) {
      logger.error('Error in getMitigationStatistics controller:', error);
      res.status(500).json({
        error: 'Failed to fetch mitigation statistics',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  measureEffectiveness = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { effectiveness } = req.body;

      const mitigation = await this.mitigationService.measureMitigationEffectiveness(
        id,
        effectiveness
      );

      if (!mitigation) {
        res.status(404).json({ error: 'Mitigation not found' });
        return;
      }

      res.json(mitigation);
    } catch (error) {
      logger.error('Error in measureEffectiveness controller:', error);
      res.status(500).json({
        error: 'Failed to measure effectiveness',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}
