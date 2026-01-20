import { Request, Response } from 'express';
import { RiskService } from '../services/RiskService';
import { RiskCategory, RiskSeverity, RiskLikelihood, RiskStatus } from '../types/risk';
import logger from '../utils/logger';

export class RiskController {
  private riskService: RiskService;

  constructor() {
    this.riskService = new RiskService();
  }

  createRisk = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        title,
        description,
        category,
        severity,
        likelihood,
        ownerId,
        relatedEntityType,
        relatedEntityId
      } = req.body;

      const risk = await this.riskService.createRisk({
        title,
        description,
        category: category as RiskCategory,
        severity: severity as RiskSeverity,
        likelihood: likelihood as RiskLikelihood,
        ownerId,
        relatedEntityType,
        relatedEntityId
      });

      res.status(201).json(risk);
    } catch (error) {
      logger.error('Error in createRisk controller:', error);
      res.status(500).json({
        error: 'Failed to create risk',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getRiskById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const risk = await this.riskService.getRiskById(id);

      if (!risk) {
        res.status(404).json({ error: 'Risk not found' });
        return;
      }

      res.json(risk);
    } catch (error) {
      logger.error('Error in getRiskById controller:', error);
      res.status(500).json({
        error: 'Failed to fetch risk',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getAllRisks = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        ownerId,
        relatedEntityType,
        relatedEntityId,
        status,
        severity,
        category
      } = req.query;

      const filters: any = {};
      if (ownerId) filters.ownerId = ownerId as string;
      if (relatedEntityType) filters.relatedEntityType = relatedEntityType as 'project' | 'model' | 'vendor';
      if (relatedEntityId) filters.relatedEntityId = relatedEntityId as string;
      if (status) filters.status = status as RiskStatus;
      if (severity) filters.severity = severity as RiskSeverity;
      if (category) filters.category = category as RiskCategory;

      const risks = await this.riskService.getAllRisks(filters);

      res.json({
        data: risks,
        count: risks.length
      });
    } catch (error) {
      logger.error('Error in getAllRisks controller:', error);
      res.status(500).json({
        error: 'Failed to fetch risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  updateRisk = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const risk = await this.riskService.updateRisk(id, updates);

      if (!risk) {
        res.status(404).json({ error: 'Risk not found' });
        return;
      }

      res.json(risk);
    } catch (error) {
      logger.error('Error in updateRisk controller:', error);
      res.status(500).json({
        error: 'Failed to update risk',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  deleteRisk = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const deleted = await this.riskService.deleteRisk(id);

      if (!deleted) {
        res.status(404).json({ error: 'Risk not found' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteRisk controller:', error);
      res.status(500).json({
        error: 'Failed to delete risk',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getRisksByEntity = async (req: Request, res: Response): Promise<void> => {
    try {
      const { entityType, entityId } = req.params;

      if (!['project', 'model', 'vendor'].includes(entityType)) {
        res.status(400).json({ error: 'Invalid entity type' });
        return;
      }

      const risks = await this.riskService.getRisksByEntity(
        entityType as 'project' | 'model' | 'vendor',
        entityId
      );

      res.json({
        data: risks,
        count: risks.length
      });
    } catch (error) {
      logger.error('Error in getRisksByEntity controller:', error);
      res.status(500).json({
        error: 'Failed to fetch risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getHighPriorityRisks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ownerId } = req.query;
      const risks = await this.riskService.getHighPriorityRisks(ownerId as string | undefined);

      res.json({
        data: risks,
        count: risks.length
      });
    } catch (error) {
      logger.error('Error in getHighPriorityRisks controller:', error);
      res.status(500).json({
        error: 'Failed to fetch high priority risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getRiskStatistics = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ownerId, relatedEntityType, relatedEntityId } = req.query;

      const filters: any = {};
      if (ownerId) filters.ownerId = ownerId as string;
      if (relatedEntityType) filters.relatedEntityType = relatedEntityType as 'project' | 'model' | 'vendor';
      if (relatedEntityId) filters.relatedEntityId = relatedEntityId as string;

      const statistics = await this.riskService.getRiskStatistics(filters);

      res.json(statistics);
    } catch (error) {
      logger.error('Error in getRiskStatistics controller:', error);
      res.status(500).json({
        error: 'Failed to fetch risk statistics',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}
