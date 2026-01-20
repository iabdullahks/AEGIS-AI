import { Request, Response } from 'express';
import { ExternalRiskRepositoryService } from '../services/ExternalRiskRepositoryService';
import logger from '../utils/logger';

export class ExternalRiskController {
  private externalRiskService: ExternalRiskRepositoryService;

  constructor() {
    this.externalRiskService = new ExternalRiskRepositoryService();
  }

  fetchExternalRisks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { source, category, severity } = req.query;

      const filters: any = {};
      if (category) filters.category = category as string;
      if (severity) filters.severity = severity as string;

      let risks;

      if (source === 'MIT') {
        risks = await this.externalRiskService.fetchMITRisks(filters);
      } else if (source === 'IBM') {
        risks = await this.externalRiskService.fetchIBMRisks(filters);
      } else {
        risks = await this.externalRiskService.fetchAllExternalRisks(filters);
      }

      res.json({
        data: risks,
        count: risks.length,
        source: source || 'all'
      });
    } catch (error) {
      logger.error('Error in fetchExternalRisks controller:', error);
      res.status(500).json({
        error: 'Failed to fetch external risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  importExternalRisk = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        externalRisk,
        ownerId,
        relatedEntityType,
        relatedEntityId
      } = req.body;

      const risk = await this.externalRiskService.importExternalRisk(
        externalRisk,
        ownerId,
        relatedEntityType,
        relatedEntityId
      );

      res.status(201).json(risk);
    } catch (error) {
      logger.error('Error in importExternalRisk controller:', error);
      res.status(500).json({
        error: 'Failed to import external risk',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  syncExternalRisks = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        ownerId,
        relatedEntityType,
        relatedEntityId,
        category,
        severity
      } = req.body;

      const filters: any = {};
      if (category) filters.category = category;
      if (severity) filters.severity = severity;

      const result = await this.externalRiskService.syncExternalRisks(
        ownerId,
        relatedEntityType,
        relatedEntityId,
        filters
      );

      res.json(result);
    } catch (error) {
      logger.error('Error in syncExternalRisks controller:', error);
      res.status(500).json({
        error: 'Failed to sync external risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  searchExternalRisks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { keyword } = req.query;

      if (!keyword) {
        res.status(400).json({ error: 'Keyword parameter is required' });
        return;
      }

      const risks = await this.externalRiskService.searchExternalRisks(keyword as string);

      res.json({
        data: risks,
        count: risks.length,
        keyword
      });
    } catch (error) {
      logger.error('Error in searchExternalRisks controller:', error);
      res.status(500).json({
        error: 'Failed to search external risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}
