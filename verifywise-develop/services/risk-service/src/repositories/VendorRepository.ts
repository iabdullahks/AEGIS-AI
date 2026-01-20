import { Vendor, VendorRisk, Risk } from '../models';
import { RiskLevel, ComplianceStatus, ContactInfo } from '../types/risk';

export class VendorRepository {
  async create(vendorData: {
    name: string;
    description: string;
    contactInfo: ContactInfo;
    riskLevel?: RiskLevel;
    complianceStatus?: ComplianceStatus;
  }): Promise<Vendor> {
    return await Vendor.create(vendorData);
  }

  async findById(id: string): Promise<Vendor | null> {
    return await Vendor.findByPk(id, {
      include: [
        {
          model: Risk,
          as: 'risks',
          through: { attributes: ['identifiedDate', 'assessmentNotes'] }
        }
      ]
    });
  }

  async findAll(filters?: {
    riskLevel?: RiskLevel;
    complianceStatus?: ComplianceStatus;
  }): Promise<Vendor[]> {
    const where: any = {};
    
    if (filters) {
      if (filters.riskLevel) where.riskLevel = filters.riskLevel;
      if (filters.complianceStatus) where.complianceStatus = filters.complianceStatus;
    }

    return await Vendor.findAll({
      where,
      include: [
        {
          model: Risk,
          as: 'risks',
          through: { attributes: ['identifiedDate', 'assessmentNotes'] }
        }
      ],
      order: [['name', 'ASC']]
    });
  }

  async findByName(name: string): Promise<Vendor | null> {
    return await Vendor.findOne({
      where: { name }
    });
  }

  async update(id: string, updates: Partial<{
    name: string;
    description: string;
    contactInfo: ContactInfo;
    riskLevel: RiskLevel;
    complianceStatus: ComplianceStatus;
  }>): Promise<Vendor | null> {
    const vendor = await Vendor.findByPk(id);
    if (!vendor) return null;
    
    await vendor.update(updates);
    return vendor;
  }

  async delete(id: string): Promise<boolean> {
    const vendor = await Vendor.findByPk(id);
    if (!vendor) return false;
    
    await vendor.destroy();
    return true;
  }

  async count(filters?: {
    riskLevel?: RiskLevel;
    complianceStatus?: ComplianceStatus;
  }): Promise<number> {
    const where: any = {};
    
    if (filters) {
      if (filters.riskLevel) where.riskLevel = filters.riskLevel;
      if (filters.complianceStatus) where.complianceStatus = filters.complianceStatus;
    }

    return await Vendor.count({ where });
  }

  async addRiskToVendor(vendorId: string, riskId: string, assessmentNotes?: string): Promise<VendorRisk> {
    return await VendorRisk.create({
      vendorId,
      riskId,
      identifiedDate: new Date(),
      assessmentNotes
    });
  }

  async removeRiskFromVendor(vendorId: string, riskId: string): Promise<boolean> {
    const vendorRisk = await VendorRisk.findOne({
      where: { vendorId, riskId }
    });

    if (!vendorRisk) return false;

    await vendorRisk.destroy();
    return true;
  }

  async getVendorRisks(vendorId: string): Promise<Risk[]> {
    const vendor = await Vendor.findByPk(vendorId, {
      include: [
        {
          model: Risk,
          as: 'risks',
          through: { attributes: ['identifiedDate', 'assessmentNotes'] }
        }
      ]
    });

    return vendor?.risks || [];
  }

  async updateVendorRiskAssessment(
    vendorId: string,
    riskId: string,
    assessmentNotes: string
  ): Promise<VendorRisk | null> {
    const vendorRisk = await VendorRisk.findOne({
      where: { vendorId, riskId }
    });

    if (!vendorRisk) return null;

    await vendorRisk.update({ assessmentNotes });
    return vendorRisk;
  }
}
