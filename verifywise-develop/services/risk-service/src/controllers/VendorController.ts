import { Request, Response } from 'express';
import { VendorService } from '../services/VendorService';
import { RiskLevel, ComplianceStatus } from '../types/risk';
import logger from '../utils/logger';

export class VendorController {
  private vendorService: VendorService;

  constructor() {
    this.vendorService = new VendorService();
  }

  createVendor = async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, contactInfo } = req.body;

      const vendor = await this.vendorService.createVendor({
        name,
        description,
        contactInfo
      });

      res.status(201).json(vendor);
    } catch (error) {
      logger.error('Error in createVendor controller:', error);
      res.status(500).json({
        error: 'Failed to create vendor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getVendorById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const vendor = await this.vendorService.getVendorById(id);

      if (!vendor) {
        res.status(404).json({ error: 'Vendor not found' });
        return;
      }

      res.json(vendor);
    } catch (error) {
      logger.error('Error in getVendorById controller:', error);
      res.status(500).json({
        error: 'Failed to fetch vendor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getAllVendors = async (req: Request, res: Response): Promise<void> => {
    try {
      const { riskLevel, complianceStatus } = req.query;

      const filters: any = {};
      if (riskLevel) filters.riskLevel = riskLevel as RiskLevel;
      if (complianceStatus) filters.complianceStatus = complianceStatus as ComplianceStatus;

      const vendors = await this.vendorService.getAllVendors(filters);

      res.json({
        data: vendors,
        count: vendors.length
      });
    } catch (error) {
      logger.error('Error in getAllVendors controller:', error);
      res.status(500).json({
        error: 'Failed to fetch vendors',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  updateVendor = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const vendor = await this.vendorService.updateVendor(id, updates);

      if (!vendor) {
        res.status(404).json({ error: 'Vendor not found' });
        return;
      }

      res.json(vendor);
    } catch (error) {
      logger.error('Error in updateVendor controller:', error);
      res.status(500).json({
        error: 'Failed to update vendor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  deleteVendor = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const deleted = await this.vendorService.deleteVendor(id);

      if (!deleted) {
        res.status(404).json({ error: 'Vendor not found' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteVendor controller:', error);
      res.status(500).json({
        error: 'Failed to delete vendor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  addRiskToVendor = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { riskId, assessmentNotes } = req.body;

      await this.vendorService.addRiskToVendor(id, riskId, assessmentNotes);

      res.status(201).json({ message: 'Risk added to vendor successfully' });
    } catch (error) {
      logger.error('Error in addRiskToVendor controller:', error);
      res.status(500).json({
        error: 'Failed to add risk to vendor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  removeRiskFromVendor = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, riskId } = req.params;

      await this.vendorService.removeRiskFromVendor(id, riskId);

      res.status(204).send();
    } catch (error) {
      logger.error('Error in removeRiskFromVendor controller:', error);
      res.status(500).json({
        error: 'Failed to remove risk from vendor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getVendorRisks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const risks = await this.vendorService.getVendorRisks(id);

      res.json({
        data: risks,
        count: risks.length
      });
    } catch (error) {
      logger.error('Error in getVendorRisks controller:', error);
      res.status(500).json({
        error: 'Failed to fetch vendor risks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  updateVendorRiskAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, riskId } = req.params;
      const { assessmentNotes } = req.body;

      await this.vendorService.updateVendorRiskAssessment(id, riskId, assessmentNotes);

      res.json({ message: 'Vendor risk assessment updated successfully' });
    } catch (error) {
      logger.error('Error in updateVendorRiskAssessment controller:', error);
      res.status(500).json({
        error: 'Failed to update vendor risk assessment',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  getVendorStatistics = async (req: Request, res: Response): Promise<void> => {
    try {
      const statistics = await this.vendorService.getVendorStatistics();

      res.json(statistics);
    } catch (error) {
      logger.error('Error in getVendorStatistics controller:', error);
      res.status(500).json({
        error: 'Failed to fetch vendor statistics',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}
