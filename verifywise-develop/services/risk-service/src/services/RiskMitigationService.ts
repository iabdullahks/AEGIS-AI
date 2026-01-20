import { RiskMitigationRepository } from '../repositories/RiskMitigationRepository';
import { RiskRepository } from '../repositories/RiskRepository';
import { RiskMitigation } from '../models';
import { MitigationStatus } from '../types/risk';
import logger from '../utils/logger';

export class RiskMitigationService {
  private mitigationRepository: RiskMitigationRepository;
  private riskRepository: RiskRepository;

  constructor() {
    this.mitigationRepository = new RiskMitigationRepository();
    this.riskRepository = new RiskRepository();
  }

  async createMitigation(mitigationData: {
    riskId: string;
    strategy: string;
    assignedTo?: string;
    notes?: string;
  }): Promise<RiskMitigation> {
    try {
      // Verify risk exists
      const risk = await this.riskRepository.findById(mitigationData.riskId);
      if (!risk) {
        throw new Error('Risk not found');
      }

      const mitigation = await this.mitigationRepository.create({
        ...mitigationData,
        status: MitigationStatus.PLANNED,
        effectiveness: 0
      });

      logger.info(`Mitigation created: ${mitigation.id}`, {
        mitigationId: mitigation.id,
        riskId: mitigation.riskId
      });

      return mitigation;
    } catch (error) {
      logger.error('Error creating mitigation:', error);
      throw error;
    }
  }

  async getMitigationById(id: string): Promise<RiskMitigation | null> {
    try {
      return await this.mitigationRepository.findById(id);
    } catch (error) {
      logger.error(`Error fetching mitigation ${id}:`, error);
      throw error;
    }
  }

  async getAllMitigations(filters?: {
    riskId?: string;
    status?: MitigationStatus;
    assignedTo?: string;
  }): Promise<RiskMitigation[]> {
    try {
      return await this.mitigationRepository.findAll(filters);
    } catch (error) {
      logger.error('Error fetching mitigations:', error);
      throw error;
    }
  }

  async getMitigationsByRisk(riskId: string): Promise<RiskMitigation[]> {
    try {
      return await this.mitigationRepository.findByRiskId(riskId);
    } catch (error) {
      logger.error(`Error fetching mitigations for risk ${riskId}:`, error);
      throw error;
    }
  }

  async getMitigationsByAssignee(assignedTo: string): Promise<RiskMitigation[]> {
    try {
      return await this.mitigationRepository.findByAssignee(assignedTo);
    } catch (error) {
      logger.error(`Error fetching mitigations for assignee ${assignedTo}:`, error);
      throw error;
    }
  }

  async updateMitigation(id: string, updates: Partial<{
    strategy: string;
    status: MitigationStatus;
    implementationDate: Date;
    effectiveness: number;
    assignedTo: string;
    notes: string;
  }>): Promise<RiskMitigation | null> {
    try {
      // Validate effectiveness if provided
      if (updates.effectiveness !== undefined) {
        if (updates.effectiveness < 0 || updates.effectiveness > 100) {
          throw new Error('Effectiveness must be between 0 and 100');
        }
      }

      // Auto-set implementation date when status changes to implemented
      if (updates.status === MitigationStatus.IMPLEMENTED && !updates.implementationDate) {
        updates.implementationDate = new Date();
      }

      const mitigation = await this.mitigationRepository.update(id, updates);

      if (mitigation) {
        logger.info(`Mitigation updated: ${mitigation.id}`, {
          mitigationId: mitigation.id,
          updates
        });
      }

      return mitigation;
    } catch (error) {
      logger.error(`Error updating mitigation ${id}:`, error);
      throw error;
    }
  }

  async deleteMitigation(id: string): Promise<boolean> {
    try {
      const deleted = await this.mitigationRepository.delete(id);

      if (deleted) {
        logger.info(`Mitigation deleted: ${id}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Error deleting mitigation ${id}:`, error);
      throw error;
    }
  }

  async getMitigationStatistics(filters?: {
    riskId?: string;
    assignedTo?: string;
  }): Promise<{
    total: number;
    byStatus: Record<MitigationStatus, number>;
    averageEffectiveness: number;
    implementedCount: number;
    pendingCount: number;
  }> {
    try {
      const mitigations = await this.mitigationRepository.findAll(filters);

      const stats = {
        total: mitigations.length,
        byStatus: {
          [MitigationStatus.PLANNED]: 0,
          [MitigationStatus.IN_PROGRESS]: 0,
          [MitigationStatus.IMPLEMENTED]: 0,
          [MitigationStatus.VERIFIED]: 0,
          [MitigationStatus.FAILED]: 0
        },
        averageEffectiveness: 0,
        implementedCount: 0,
        pendingCount: 0
      };

      let totalEffectiveness = 0;
      let implementedCount = 0;

      mitigations.forEach(mitigation => {
        stats.byStatus[mitigation.status]++;

        if (mitigation.status === MitigationStatus.IMPLEMENTED || 
            mitigation.status === MitigationStatus.VERIFIED) {
          totalEffectiveness += mitigation.effectiveness;
          implementedCount++;
          stats.implementedCount++;
        }

        if (mitigation.status === MitigationStatus.PLANNED || 
            mitigation.status === MitigationStatus.IN_PROGRESS) {
          stats.pendingCount++;
        }
      });

      stats.averageEffectiveness = implementedCount > 0 
        ? totalEffectiveness / implementedCount 
        : 0;

      return stats;
    } catch (error) {
      logger.error('Error calculating mitigation statistics:', error);
      throw error;
    }
  }

  async measureMitigationEffectiveness(
    mitigationId: string,
    effectiveness: number
  ): Promise<RiskMitigation | null> {
    try {
      if (effectiveness < 0 || effectiveness > 100) {
        throw new Error('Effectiveness must be between 0 and 100');
      }

      const mitigation = await this.mitigationRepository.update(mitigationId, {
        effectiveness,
        status: MitigationStatus.VERIFIED
      });

      if (mitigation) {
        logger.info(`Mitigation effectiveness measured: ${mitigationId}`, {
          mitigationId,
          effectiveness
        });
      }

      return mitigation;
    } catch (error) {
      logger.error(`Error measuring mitigation effectiveness:`, error);
      throw error;
    }
  }
}
