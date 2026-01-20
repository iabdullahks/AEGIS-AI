import { Risk, RiskMitigation, RiskAssessment } from '../models';
import { RiskCategory, RiskSeverity, RiskLikelihood, RiskStatus } from '../types/risk';

export class RiskRepository {
  async create(riskData: {
    title: string;
    description: string;
    category: RiskCategory;
    severity: RiskSeverity;
    likelihood: RiskLikelihood;
    riskScore: number;
    ownerId: string;
    relatedEntityType: 'project' | 'model' | 'vendor';
    relatedEntityId: string;
    status?: RiskStatus;
  }): Promise<Risk> {
    return await Risk.create(riskData);
  }

  async findById(id: string): Promise<Risk | null> {
    return await Risk.findByPk(id, {
      include: [
        { model: RiskMitigation, as: 'mitigations' },
        { model: RiskAssessment, as: 'assessments' }
      ]
    });
  }

  async findAll(filters?: {
    ownerId?: string;
    relatedEntityType?: 'project' | 'model' | 'vendor';
    relatedEntityId?: string;
    status?: RiskStatus;
    severity?: RiskSeverity;
    category?: RiskCategory;
  }): Promise<Risk[]> {
    const where: any = {};
    
    if (filters) {
      if (filters.ownerId) where.ownerId = filters.ownerId;
      if (filters.relatedEntityType) where.relatedEntityType = filters.relatedEntityType;
      if (filters.relatedEntityId) where.relatedEntityId = filters.relatedEntityId;
      if (filters.status) where.status = filters.status;
      if (filters.severity) where.severity = filters.severity;
      if (filters.category) where.category = filters.category;
    }

    return await Risk.findAll({
      where,
      include: [
        { model: RiskMitigation, as: 'mitigations' },
        { model: RiskAssessment, as: 'assessments' }
      ],
      order: [['createdAt', 'DESC']]
    });
  }

  async update(id: string, updates: Partial<{
    title: string;
    description: string;
    category: RiskCategory;
    severity: RiskSeverity;
    likelihood: RiskLikelihood;
    riskScore: number;
    status: RiskStatus;
  }>): Promise<Risk | null> {
    const risk = await Risk.findByPk(id);
    if (!risk) return null;
    
    await risk.update(updates);
    return risk;
  }

  async delete(id: string): Promise<boolean> {
    const risk = await Risk.findByPk(id);
    if (!risk) return false;
    
    await risk.destroy();
    return true;
  }

  async count(filters?: {
    ownerId?: string;
    relatedEntityType?: 'project' | 'model' | 'vendor';
    relatedEntityId?: string;
    status?: RiskStatus;
    severity?: RiskSeverity;
  }): Promise<number> {
    const where: any = {};
    
    if (filters) {
      if (filters.ownerId) where.ownerId = filters.ownerId;
      if (filters.relatedEntityType) where.relatedEntityType = filters.relatedEntityType;
      if (filters.relatedEntityId) where.relatedEntityId = filters.relatedEntityId;
      if (filters.status) where.status = filters.status;
      if (filters.severity) where.severity = filters.severity;
    }

    return await Risk.count({ where });
  }

  async findByRelatedEntity(
    entityType: 'project' | 'model' | 'vendor',
    entityId: string
  ): Promise<Risk[]> {
    return await Risk.findAll({
      where: {
        relatedEntityType: entityType,
        relatedEntityId: entityId
      },
      include: [
        { model: RiskMitigation, as: 'mitigations' },
        { model: RiskAssessment, as: 'assessments' }
      ],
      order: [['riskScore', 'DESC']]
    });
  }

  async findHighPriorityRisks(ownerId?: string): Promise<Risk[]> {
    const where: any = {
      severity: [RiskSeverity.CRITICAL, RiskSeverity.HIGH],
      status: [RiskStatus.IDENTIFIED, RiskStatus.ASSESSED, RiskStatus.MITIGATING]
    };
    
    if (ownerId) {
      where.ownerId = ownerId;
    }

    return await Risk.findAll({
      where,
      include: [
        { model: RiskMitigation, as: 'mitigations' },
        { model: RiskAssessment, as: 'assessments' }
      ],
      order: [['riskScore', 'DESC']],
      limit: 50
    });
  }
}
