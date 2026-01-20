import { RiskRepository } from '../repositories/RiskRepository';
import { Risk } from '../models';
import {
  RiskCategory,
  RiskSeverity,
  RiskLikelihood,
  RiskStatus
} from '../types/risk';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';

export class RiskService {
  private riskRepository: RiskRepository;

  constructor() {
    this.riskRepository = new RiskRepository();
  }

  /**
   * Calculate risk score based on severity and likelihood
   * Score ranges from 0-100
   */
  private calculateRiskScore(severity: RiskSeverity, likelihood: RiskLikelihood): number {
    const severityScores = {
      [RiskSeverity.CRITICAL]: 10,
      [RiskSeverity.HIGH]: 7,
      [RiskSeverity.MEDIUM]: 5,
      [RiskSeverity.LOW]: 3
    };

    const likelihoodScores = {
      [RiskLikelihood.VERY_HIGH]: 10,
      [RiskLikelihood.HIGH]: 7,
      [RiskLikelihood.MEDIUM]: 5,
      [RiskLikelihood.LOW]: 3,
      [RiskLikelihood.VERY_LOW]: 1
    };

    const severityScore = severityScores[severity];
    const likelihoodScore = likelihoodScores[likelihood];

    // Risk Score = (Severity * Likelihood) normalized to 0-100
    return (severityScore * likelihoodScore);
  }

  /**
   * Prioritize risks based on score, status, and other factors
   */
  private prioritizeRisks(risks: Risk[]): Risk[] {
    return risks.sort((a, b) => {
      // First priority: Status (open risks first)
      const statusPriority = {
        [RiskStatus.IDENTIFIED]: 5,
        [RiskStatus.ASSESSED]: 4,
        [RiskStatus.MITIGATING]: 3,
        [RiskStatus.MITIGATED]: 2,
        [RiskStatus.ACCEPTED]: 1,
        [RiskStatus.CLOSED]: 0
      };

      const statusDiff = statusPriority[b.status] - statusPriority[a.status];
      if (statusDiff !== 0) return statusDiff;

      // Second priority: Risk score
      return b.riskScore - a.riskScore;
    });
  }

  async createRisk(riskData: {
    title: string;
    description: string;
    category: RiskCategory;
    severity: RiskSeverity;
    likelihood: RiskLikelihood;
    ownerId: string;
    relatedEntityType: 'project' | 'model' | 'vendor';
    relatedEntityId: string;
  }): Promise<Risk> {
    try {
      // Calculate risk score
      const riskScore = this.calculateRiskScore(riskData.severity, riskData.likelihood);

      const risk = await this.riskRepository.create({
        ...riskData,
        riskScore,
        status: RiskStatus.IDENTIFIED
      });

      logger.info(`Risk created: ${risk.id}`, {
        riskId: risk.id,
        title: risk.title,
        severity: risk.severity,
        riskScore: risk.riskScore
      });

      // Publish risk.identified event
      await eventPublisher.publish('risk.identified', {
        riskId: risk.id,
        title: risk.title,
        description: risk.description,
        category: risk.category,
        severity: risk.severity,
        likelihood: risk.likelihood,
        riskScore: risk.riskScore,
        relatedEntityType: risk.relatedEntityType,
        relatedEntityId: risk.relatedEntityId,
        ownerId: risk.ownerId,
      });

      return risk;
    } catch (error) {
      logger.error('Error creating risk:', error);
      throw error;
    }
  }

  async getRiskById(id: string): Promise<Risk | null> {
    try {
      return await this.riskRepository.findById(id);
    } catch (error) {
      logger.error(`Error fetching risk ${id}:`, error);
      throw error;
    }
  }

  async getAllRisks(filters?: {
    ownerId?: string;
    relatedEntityType?: 'project' | 'model' | 'vendor';
    relatedEntityId?: string;
    status?: RiskStatus;
    severity?: RiskSeverity;
    category?: RiskCategory;
  }): Promise<Risk[]> {
    try {
      const risks = await this.riskRepository.findAll(filters);
      return this.prioritizeRisks(risks);
    } catch (error) {
      logger.error('Error fetching risks:', error);
      throw error;
    }
  }

  async updateRisk(id: string, updates: Partial<{
    title: string;
    description: string;
    category: RiskCategory;
    severity: RiskSeverity;
    likelihood: RiskLikelihood;
    status: RiskStatus;
  }>): Promise<Risk | null> {
    try {
      // Get current risk for comparison
      const currentRisk = await this.riskRepository.findById(id);
      if (!currentRisk) return null;

      // Recalculate risk score if severity or likelihood changed
      if (updates.severity || updates.likelihood) {
        const severity = updates.severity || currentRisk.severity;
        const likelihood = updates.likelihood || currentRisk.likelihood;
        updates['riskScore'] = this.calculateRiskScore(severity, likelihood);
      }

      const risk = await this.riskRepository.update(id, updates);

      if (risk) {
        logger.info(`Risk updated: ${risk.id}`, {
          riskId: risk.id,
          updates
        });

        // Publish appropriate event based on status change
        if (updates.status) {
          if (updates.status === RiskStatus.ASSESSED) {
            await eventPublisher.publish('risk.assessed', {
              riskId: risk.id,
              title: risk.title,
              description: risk.description,
              category: risk.category,
              severity: risk.severity,
              likelihood: risk.likelihood,
              riskScore: risk.riskScore,
              status: risk.status,
              relatedEntityType: risk.relatedEntityType,
              relatedEntityId: risk.relatedEntityId,
              ownerId: risk.ownerId,
            });
          } else if (updates.status === RiskStatus.MITIGATED) {
            await eventPublisher.publish('risk.mitigated', {
              riskId: risk.id,
              title: risk.title,
              description: risk.description,
              category: risk.category,
              severity: risk.severity,
              riskScore: risk.riskScore,
              status: risk.status,
              relatedEntityType: risk.relatedEntityType,
              relatedEntityId: risk.relatedEntityId,
              ownerId: risk.ownerId,
            });
          }
        }

        // Publish risk.escalated event if severity increased to high or critical
        if (updates.severity && 
            (updates.severity === RiskSeverity.HIGH || updates.severity === RiskSeverity.CRITICAL) &&
            (currentRisk.severity === RiskSeverity.LOW || currentRisk.severity === RiskSeverity.MEDIUM)) {
          await eventPublisher.publish('risk.escalated', {
            riskId: risk.id,
            title: risk.title,
            description: risk.description,
            category: risk.category,
            previousSeverity: currentRisk.severity,
            newSeverity: risk.severity,
            riskScore: risk.riskScore,
            relatedEntityType: risk.relatedEntityType,
            relatedEntityId: risk.relatedEntityId,
            ownerId: risk.ownerId,
          });
        }
      }

      return risk;
    } catch (error) {
      logger.error(`Error updating risk ${id}:`, error);
      throw error;
    }
  }

  async deleteRisk(id: string): Promise<boolean> {
    try {
      const deleted = await this.riskRepository.delete(id);

      if (deleted) {
        logger.info(`Risk deleted: ${id}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Error deleting risk ${id}:`, error);
      throw error;
    }
  }

  async getRisksByEntity(
    entityType: 'project' | 'model' | 'vendor',
    entityId: string
  ): Promise<Risk[]> {
    try {
      const risks = await this.riskRepository.findByRelatedEntity(entityType, entityId);
      return this.prioritizeRisks(risks);
    } catch (error) {
      logger.error(`Error fetching risks for ${entityType} ${entityId}:`, error);
      throw error;
    }
  }

  async getHighPriorityRisks(ownerId?: string): Promise<Risk[]> {
    try {
      return await this.riskRepository.findHighPriorityRisks(ownerId);
    } catch (error) {
      logger.error('Error fetching high priority risks:', error);
      throw error;
    }
  }

  async getRiskStatistics(filters?: {
    ownerId?: string;
    relatedEntityType?: 'project' | 'model' | 'vendor';
    relatedEntityId?: string;
  }): Promise<{
    total: number;
    bySeverity: Record<RiskSeverity, number>;
    byStatus: Record<RiskStatus, number>;
    byCategory: Record<RiskCategory, number>;
    averageRiskScore: number;
  }> {
    try {
      const risks = await this.riskRepository.findAll(filters);

      const stats = {
        total: risks.length,
        bySeverity: {
          [RiskSeverity.CRITICAL]: 0,
          [RiskSeverity.HIGH]: 0,
          [RiskSeverity.MEDIUM]: 0,
          [RiskSeverity.LOW]: 0
        },
        byStatus: {
          [RiskStatus.IDENTIFIED]: 0,
          [RiskStatus.ASSESSED]: 0,
          [RiskStatus.MITIGATING]: 0,
          [RiskStatus.MITIGATED]: 0,
          [RiskStatus.ACCEPTED]: 0,
          [RiskStatus.CLOSED]: 0
        },
        byCategory: {
          [RiskCategory.TECHNICAL]: 0,
          [RiskCategory.OPERATIONAL]: 0,
          [RiskCategory.COMPLIANCE]: 0,
          [RiskCategory.SECURITY]: 0,
          [RiskCategory.PRIVACY]: 0,
          [RiskCategory.ETHICAL]: 0,
          [RiskCategory.FINANCIAL]: 0,
          [RiskCategory.REPUTATIONAL]: 0
        },
        averageRiskScore: 0
      };

      let totalScore = 0;

      risks.forEach(risk => {
        stats.bySeverity[risk.severity]++;
        stats.byStatus[risk.status]++;
        stats.byCategory[risk.category]++;
        totalScore += risk.riskScore;
      });

      stats.averageRiskScore = risks.length > 0 ? totalScore / risks.length : 0;

      return stats;
    } catch (error) {
      logger.error('Error calculating risk statistics:', error);
      throw error;
    }
  }
}
