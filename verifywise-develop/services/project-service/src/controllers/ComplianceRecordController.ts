import { Request, Response } from 'express';
import { 
  ComplianceRecordService, 
  CreateComplianceRecordRequest, 
  UpdateComplianceRecordRequest, 
  ComplianceRecordFilters 
} from '../services/ComplianceRecordService';
import { ComplianceFramework, CEMarkingStatus } from '../types/project';
import logger from '../utils/logger';

export class ComplianceRecordController {
  private complianceRecordService: ComplianceRecordService;

  constructor() {
    this.complianceRecordService = new ComplianceRecordService();
  }

  // Create a new compliance record
  createComplianceRecord = async (req: Request, res: Response): Promise<void> => {
    try {
      const recordData: CreateComplianceRecordRequest = req.body;

      // Validate required fields
      if (!recordData.projectId || !recordData.framework) {
        res.status(400).json({
          error: 'Project ID and framework are required',
        });
        return;
      }

      // Validate framework
      if (!Object.values(ComplianceFramework).includes(recordData.framework)) {
        res.status(400).json({
          error: 'Invalid compliance framework',
        });
        return;
      }

      // Validate CE marking status if provided
      if (recordData.ceMarkingStatus && !Object.values(CEMarkingStatus).includes(recordData.ceMarkingStatus)) {
        res.status(400).json({
          error: 'Invalid CE marking status',
        });
        return;
      }

      // Validate CE marking date if provided
      if (recordData.ceMarkingDate) {
        const ceMarkingDate = new Date(recordData.ceMarkingDate);
        if (isNaN(ceMarkingDate.getTime())) {
          res.status(400).json({
            error: 'Invalid CE marking date format',
          });
          return;
        }
        recordData.ceMarkingDate = ceMarkingDate;
      }

      const record = await this.complianceRecordService.createComplianceRecord(recordData);
      res.status(201).json(record);
    } catch (error) {
      logger.error('Error in createComplianceRecord:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else if (error instanceof Error && error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get compliance record by ID
  getComplianceRecordById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({ error: 'Compliance record ID is required' });
        return;
      }

      const record = await this.complianceRecordService.getComplianceRecordById(id);

      if (!record) {
        res.status(404).json({ error: 'Compliance record not found' });
        return;
      }

      res.json(record);
    } catch (error) {
      logger.error('Error in getComplianceRecordById:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Get compliance records with filters
  getComplianceRecords = async (req: Request, res: Response): Promise<void> => {
    try {
      const filters: ComplianceRecordFilters = {};

      // Extract filters from query parameters
      if (req.query.projectId) {
        filters.projectId = req.query.projectId as string;
      }

      if (req.query.framework) {
        const framework = req.query.framework as string;
        if (!Object.values(ComplianceFramework).includes(framework as ComplianceFramework)) {
          res.status(400).json({ error: 'Invalid framework value' });
          return;
        }
        filters.framework = framework as ComplianceFramework;
      }

      if (req.query.ceMarkingStatus) {
        const status = req.query.ceMarkingStatus as string;
        if (!Object.values(CEMarkingStatus).includes(status as CEMarkingStatus)) {
          res.status(400).json({ error: 'Invalid CE marking status value' });
          return;
        }
        filters.ceMarkingStatus = status as CEMarkingStatus;
      }

      if (req.query.expiringSoon === 'true') {
        filters.expiringSoon = true;
      }

      // Ensure at least one filter is provided
      if (Object.keys(filters).length === 0) {
        res.status(400).json({ error: 'At least one filter parameter is required' });
        return;
      }

      const records = await this.complianceRecordService.getFilteredComplianceRecords(filters);
      res.json(records);
    } catch (error) {
      logger.error('Error in getComplianceRecords:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get compliance records by project ID
  getComplianceRecordsByProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const { projectId } = req.params;

      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }

      const records = await this.complianceRecordService.getComplianceRecordsByProject(projectId);
      res.json(records);
    } catch (error) {
      logger.error('Error in getComplianceRecordsByProject:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Update compliance record
  updateComplianceRecord = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates: UpdateComplianceRecordRequest = req.body;

      if (!id) {
        res.status(400).json({ error: 'Compliance record ID is required' });
        return;
      }

      // Validate framework if provided
      if (updates.framework && !Object.values(ComplianceFramework).includes(updates.framework)) {
        res.status(400).json({ error: 'Invalid framework value' });
        return;
      }

      // Validate CE marking status if provided
      if (updates.ceMarkingStatus && !Object.values(CEMarkingStatus).includes(updates.ceMarkingStatus)) {
        res.status(400).json({ error: 'Invalid CE marking status value' });
        return;
      }

      // Validate CE marking date if provided
      if (updates.ceMarkingDate) {
        const ceMarkingDate = new Date(updates.ceMarkingDate);
        if (isNaN(ceMarkingDate.getTime())) {
          res.status(400).json({ error: 'Invalid CE marking date format' });
          return;
        }
        updates.ceMarkingDate = ceMarkingDate;
      }

      const updatedRecord = await this.complianceRecordService.updateComplianceRecord(id, updates);

      if (!updatedRecord) {
        res.status(404).json({ error: 'Compliance record not found' });
        return;
      }

      res.json(updatedRecord);
    } catch (error) {
      logger.error('Error in updateComplianceRecord:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else if (error instanceof Error && error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Delete compliance record
  deleteComplianceRecord = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({ error: 'Compliance record ID is required' });
        return;
      }

      const deleted = await this.complianceRecordService.deleteComplianceRecord(id);

      if (!deleted) {
        res.status(404).json({ error: 'Compliance record not found' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteComplianceRecord:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Update CE marking status
  updateCEMarkingStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { ceMarkingStatus, ceMarkingNumber, ceMarkingDate } = req.body;

      if (!id) {
        res.status(400).json({ error: 'Compliance record ID is required' });
        return;
      }

      if (!ceMarkingStatus || !Object.values(CEMarkingStatus).includes(ceMarkingStatus)) {
        res.status(400).json({ error: 'Valid CE marking status is required' });
        return;
      }

      let parsedCEMarkingDate: Date | undefined;
      if (ceMarkingDate) {
        parsedCEMarkingDate = new Date(ceMarkingDate);
        if (isNaN(parsedCEMarkingDate.getTime())) {
          res.status(400).json({ error: 'Invalid CE marking date format' });
          return;
        }
      }

      const updatedRecord = await this.complianceRecordService.updateCEMarkingStatus(
        id, 
        ceMarkingStatus, 
        ceMarkingNumber, 
        parsedCEMarkingDate
      );

      if (!updatedRecord) {
        res.status(404).json({ error: 'Compliance record not found' });
        return;
      }

      res.json(updatedRecord);
    } catch (error) {
      logger.error('Error in updateCEMarkingStatus:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else if (error instanceof Error && error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  };

  // Get CE marking by number
  getCEMarkingByNumber = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ceMarkingNumber } = req.params;

      if (!ceMarkingNumber) {
        res.status(400).json({ error: 'CE marking number is required' });
        return;
      }

      const record = await this.complianceRecordService.getCEMarkingByNumber(ceMarkingNumber);

      if (!record) {
        res.status(404).json({ error: 'CE marking not found' });
        return;
      }

      res.json(record);
    } catch (error) {
      logger.error('Error in getCEMarkingByNumber:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Get CE marking statistics
  getCEMarkingStatistics = async (req: Request, res: Response): Promise<void> => {
    try {
      const statistics = await this.complianceRecordService.getCEMarkingStatistics();
      res.json(statistics);
    } catch (error) {
      logger.error('Error in getCEMarkingStatistics:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Get expiring CE markings
  getExpiringCEMarkings = async (req: Request, res: Response): Promise<void> => {
    try {
      const daysAhead = req.query.daysAhead ? parseInt(req.query.daysAhead as string) : 30;

      if (isNaN(daysAhead) || daysAhead < 1) {
        res.status(400).json({ error: 'Days ahead must be a positive number' });
        return;
      }

      const records = await this.complianceRecordService.getExpiringSoonRecords(daysAhead);
      res.json(records);
    } catch (error) {
      logger.error('Error in getExpiringCEMarkings:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}