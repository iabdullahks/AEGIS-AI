import { VendorRepository } from '../repositories/VendorRepository';
import { RiskRepository } from '../repositories/RiskRepository';
import { Vendor, Risk } from '../models';
import { RiskLevel, ComplianceStatus, ContactInfo, RiskSeverity } from '../types/risk';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';

export class VendorService {
  private vendorRepository: VendorRepository;
  private riskRepository: RiskRepository;

  constructor() {
    this.vendorRepository = new VendorRepository();
    this.riskRepository = new RiskRepository();
  }

  /**
   * Assess vendor risk level based on associated risks
   */
  private async assessVendorRiskLevel(vendorId: string): Promise<RiskLevel> {
    const risks = await this.vendorRepository.getVendorRisks(vendorId);

    if (risks.length === 0) {
      return RiskLevel.MINIMAL;
    }

    // Count risks by severity
    const criticalCount = risks.filter(r => r.severity === RiskSeverity.CRITICAL).length;
    const highCount = risks.filter(r => r.severity === RiskSeverity.HIGH).length;
    const mediumCount = risks.filter(r => r.severity === RiskSeverity.MEDIUM).length;

    // Determine overall risk level
    if (criticalCount > 0) {
      return RiskLevel.CRITICAL;
    } else if (highCount >= 3) {
      return RiskLevel.HIGH;
    } else if (highCount > 0 || mediumCount >= 5) {
      return RiskLevel.MEDIUM;
    } else if (mediumCount > 0) {
      return RiskLevel.LOW;
    } else {
      return RiskLevel.MINIMAL;
    }
  }

  async createVendor(vendorData: {
    name: string;
    description: string;
    contactInfo: ContactInfo;
  }): Promise<Vendor> {
    try {
      // Check if vendor with same name already exists
      const existing = await this.vendorRepository.findByName(vendorData.name);
      if (existing) {
        throw new Error(`Vendor with name "${vendorData.name}" already exists`);
      }

      const vendor = await this.vendorRepository.create({
        ...vendorData,
        riskLevel: RiskLevel.MINIMAL,
        complianceStatus: ComplianceStatus.NOT_ASSESSED
      });

      logger.info(`Vendor created: ${vendor.id}`, {
        vendorId: vendor.id,
        name: vendor.name
      });

      // Publish vendor.added event
      await eventPublisher.publish('vendor.added', {
        vendorId: vendor.id,
        name: vendor.name,
        description: vendor.description,
        riskLevel: vendor.riskLevel,
        complianceStatus: vendor.complianceStatus,
        contactInfo: vendor.contactInfo,
      });

      return vendor;
    } catch (error) {
      logger.error('Error creating vendor:', error);
      throw error;
    }
  }

  async getVendorById(id: string): Promise<Vendor | null> {
    try {
      return await this.vendorRepository.findById(id);
    } catch (error) {
      logger.error(`Error fetching vendor ${id}:`, error);
      throw error;
    }
  }

  async getAllVendors(filters?: {
    riskLevel?: RiskLevel;
    complianceStatus?: ComplianceStatus;
  }): Promise<Vendor[]> {
    try {
      return await this.vendorRepository.findAll(filters);
    } catch (error) {
      logger.error('Error fetching vendors:', error);
      throw error;
    }
  }

  async updateVendor(id: string, updates: Partial<{
    name: string;
    description: string;
    contactInfo: ContactInfo;
    complianceStatus: ComplianceStatus;
  }>): Promise<Vendor | null> {
    try {
      // If name is being updated, check for duplicates
      if (updates.name) {
        const existing = await this.vendorRepository.findByName(updates.name);
        if (existing && existing.id !== id) {
          throw new Error(`Vendor with name "${updates.name}" already exists`);
        }
      }

      const vendor = await this.vendorRepository.update(id, updates);

      if (vendor) {
        logger.info(`Vendor updated: ${vendor.id}`, {
          vendorId: vendor.id,
          updates
        });
      }

      return vendor;
    } catch (error) {
      logger.error(`Error updating vendor ${id}:`, error);
      throw error;
    }
  }

  async deleteVendor(id: string): Promise<boolean> {
    try {
      const deleted = await this.vendorRepository.delete(id);

      if (deleted) {
        logger.info(`Vendor deleted: ${id}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Error deleting vendor ${id}:`, error);
      throw error;
    }
  }

  async addRiskToVendor(
    vendorId: string,
    riskId: string,
    assessmentNotes?: string
  ): Promise<void> {
    try {
      // Verify vendor and risk exist
      const vendor = await this.vendorRepository.findById(vendorId);
      if (!vendor) {
        throw new Error('Vendor not found');
      }

      const risk = await this.riskRepository.findById(riskId);
      if (!risk) {
        throw new Error('Risk not found');
      }

      // Add risk to vendor
      await this.vendorRepository.addRiskToVendor(vendorId, riskId, assessmentNotes);

      // Reassess vendor risk level
      const newRiskLevel = await this.assessVendorRiskLevel(vendorId);
      await this.vendorRepository.update(vendorId, { riskLevel: newRiskLevel });

      logger.info(`Risk ${riskId} added to vendor ${vendorId}`, {
        vendorId,
        riskId,
        newRiskLevel
      });

      // Publish vendor.risk_identified event
      await eventPublisher.publish('vendor.risk_identified', {
        vendorId: vendor.id,
        vendorName: vendor.name,
        riskId: risk.id,
        riskTitle: risk.title,
        riskSeverity: risk.severity,
        riskScore: risk.riskScore,
        vendorRiskLevel: newRiskLevel,
        assessmentNotes,
      });
    } catch (error) {
      logger.error(`Error adding risk to vendor:`, error);
      throw error;
    }
  }

  async removeRiskFromVendor(vendorId: string, riskId: string): Promise<void> {
    try {
      const removed = await this.vendorRepository.removeRiskFromVendor(vendorId, riskId);

      if (!removed) {
        throw new Error('Vendor risk association not found');
      }

      // Reassess vendor risk level
      const newRiskLevel = await this.assessVendorRiskLevel(vendorId);
      await this.vendorRepository.update(vendorId, { riskLevel: newRiskLevel });

      logger.info(`Risk ${riskId} removed from vendor ${vendorId}`, {
        vendorId,
        riskId,
        newRiskLevel
      });
    } catch (error) {
      logger.error(`Error removing risk from vendor:`, error);
      throw error;
    }
  }

  async getVendorRisks(vendorId: string): Promise<Risk[]> {
    try {
      return await this.vendorRepository.getVendorRisks(vendorId);
    } catch (error) {
      logger.error(`Error fetching vendor risks for ${vendorId}:`, error);
      throw error;
    }
  }

  async updateVendorRiskAssessment(
    vendorId: string,
    riskId: string,
    assessmentNotes: string
  ): Promise<void> {
    try {
      const updated = await this.vendorRepository.updateVendorRiskAssessment(
        vendorId,
        riskId,
        assessmentNotes
      );

      if (!updated) {
        throw new Error('Vendor risk association not found');
      }

      logger.info(`Vendor risk assessment updated`, {
        vendorId,
        riskId
      });
    } catch (error) {
      logger.error(`Error updating vendor risk assessment:`, error);
      throw error;
    }
  }

  async getVendorStatistics(): Promise<{
    total: number;
    byRiskLevel: Record<RiskLevel, number>;
    byComplianceStatus: Record<ComplianceStatus, number>;
  }> {
    try {
      const vendors = await this.vendorRepository.findAll();

      const stats = {
        total: vendors.length,
        byRiskLevel: {
          [RiskLevel.CRITICAL]: 0,
          [RiskLevel.HIGH]: 0,
          [RiskLevel.MEDIUM]: 0,
          [RiskLevel.LOW]: 0,
          [RiskLevel.MINIMAL]: 0
        },
        byComplianceStatus: {
          [ComplianceStatus.COMPLIANT]: 0,
          [ComplianceStatus.NON_COMPLIANT]: 0,
          [ComplianceStatus.PARTIALLY_COMPLIANT]: 0,
          [ComplianceStatus.UNDER_REVIEW]: 0,
          [ComplianceStatus.NOT_ASSESSED]: 0
        }
      };

      vendors.forEach(vendor => {
        stats.byRiskLevel[vendor.riskLevel]++;
        stats.byComplianceStatus[vendor.complianceStatus]++;
      });

      return stats;
    } catch (error) {
      logger.error('Error calculating vendor statistics:', error);
      throw error;
    }
  }
}
