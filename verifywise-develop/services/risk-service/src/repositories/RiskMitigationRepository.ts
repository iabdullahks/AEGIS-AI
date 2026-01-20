import { RiskMitigation } from '../models';
import { MitigationStatus } from '../types/risk';

export class RiskMitigationRepository {
  async create(mitigationData: {
    riskId: string;
    strategy: string;
    status?: MitigationStatus;
    implementationDate?: Date;
    effectiveness?: number;
    assignedTo?: string;
    notes?: string;
  }): Promise<RiskMitigation> {
    return await RiskMitigation.create(mitigationData);
  }

  async findById(id: string): Promise<RiskMitigation | null> {
    return await RiskMitigation.findByPk(id);
  }

  async findAll(filters?: {
    riskId?: string;
    status?: MitigationStatus;
    assignedTo?: string;
  }): Promise<RiskMitigation[]> {
    const where: any = {};
    
    if (filters) {
      if (filters.riskId) where.riskId = filters.riskId;
      if (filters.status) where.status = filters.status;
      if (filters.assignedTo) where.assignedTo = filters.assignedTo;
    }

    return await RiskMitigation.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });
  }

  async findByRiskId(riskId: string): Promise<RiskMitigation[]> {
    return await RiskMitigation.findAll({
      where: { riskId },
      order: [['createdAt', 'DESC']]
    });
  }

  async findByAssignee(assignedTo: string): Promise<RiskMitigation[]> {
    return await RiskMitigation.findAll({
      where: { assignedTo },
      order: [['createdAt', 'DESC']]
    });
  }

  async update(id: string, updates: Partial<{
    strategy: string;
    status: MitigationStatus;
    implementationDate: Date;
    effectiveness: number;
    assignedTo: string;
    notes: string;
  }>): Promise<RiskMitigation | null> {
    const mitigation = await RiskMitigation.findByPk(id);
    if (!mitigation) return null;
    
    await mitigation.update(updates);
    return mitigation;
  }

  async delete(id: string): Promise<boolean> {
    const mitigation = await RiskMitigation.findByPk(id);
    if (!mitigation) return false;
    
    await mitigation.destroy();
    return true;
  }

  async count(filters?: {
    riskId?: string;
    status?: MitigationStatus;
    assignedTo?: string;
  }): Promise<number> {
    const where: any = {};
    
    if (filters) {
      if (filters.riskId) where.riskId = filters.riskId;
      if (filters.status) where.status = filters.status;
      if (filters.assignedTo) where.assignedTo = filters.assignedTo;
    }

    return await RiskMitigation.count({ where });
  }

  async getAverageEffectiveness(riskId?: string): Promise<number> {
    const where: any = {
      status: MitigationStatus.IMPLEMENTED
    };

    if (riskId) {
      where.riskId = riskId;
    }

    const mitigations = await RiskMitigation.findAll({ where });

    if (mitigations.length === 0) return 0;

    const totalEffectiveness = mitigations.reduce((sum, m) => sum + m.effectiveness, 0);
    return totalEffectiveness / mitigations.length;
  }
}
