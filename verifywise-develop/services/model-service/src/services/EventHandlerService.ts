import { logger } from '../utils/logger';
import ModelService from './ModelService';
import ModelMetricsService from './ModelMetricsService';
import ModelRepository from '../repositories/ModelRepository';
import { ModelMetricsCreationAttributes } from '../types/model';

/**
 * Domain Event Interface
 * Represents the structure of events received from the event bus
 */
export interface DomainEvent {
  id: string;
  type: string;
  source: string;
  timestamp: string;
  correlationId?: string;
  payload: Record<string, any>;
  metadata?: {
    version?: string;
    retryCount?: number;
    userId?: string;
    tenantId?: string;
  };
}

/**
 * Evaluation Completed Event Payload
 * Payload structure for evaluation.completed events from Evaluation Service
 */
export interface EvaluationCompletedPayload {
  evaluationId: string;
  modelId: string;
  versionId?: string;
  status: 'completed' | 'failed';
  results?: {
    overallScore?: number;
    metrics?: {
      accuracy?: number;
      precision?: number;
      recall?: number;
      f1Score?: number;
      auc?: number;
      rmse?: number;
      mae?: number;
    };
    biasMetrics?: Record<string, number>;
    fairnessMetrics?: Record<string, number>;
    customMetrics?: Record<string, number>;
  };
  evaluationDate: string;
  testSuiteId?: string;
  datasetSize?: number;
  evaluationContext?: string;
}

/**
 * Risk Identified Event Payload
 * Payload structure for risk.identified events from Risk Service
 */
export interface RiskIdentifiedPayload {
  riskId: string;
  title: string;
  description?: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  likelihood: 'rare' | 'unlikely' | 'possible' | 'likely' | 'almost_certain';
  riskScore: number;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  ownerId?: string;
  mitigationStrategy?: string;
}

/**
 * Event Handler Service
 * Handles incoming domain events and performs appropriate actions
 */
export class EventHandlerService {
  /**
   * Handle evaluation.completed event
   * Updates model metrics based on evaluation results
   */
  async handleEvaluationCompleted(event: DomainEvent): Promise<void> {
    const payload = event.payload as EvaluationCompletedPayload;
    
    logger.info('Handling evaluation.completed event', {
      eventId: event.id,
      evaluationId: payload.evaluationId,
      modelId: payload.modelId,
      status: payload.status,
    });

    try {
      // Verify the model exists
      const modelExists = await ModelRepository.exists(payload.modelId);
      if (!modelExists) {
        logger.warn('Model not found for evaluation event', {
          modelId: payload.modelId,
          evaluationId: payload.evaluationId,
        });
        return;
      }

      // Only process successful evaluations with results
      if (payload.status !== 'completed' || !payload.results) {
        logger.info('Skipping evaluation event - not completed or no results', {
          evaluationId: payload.evaluationId,
          status: payload.status,
        });
        return;
      }

      // Create metrics record from evaluation results
      const metricsData: ModelMetricsCreationAttributes = {
        modelId: payload.modelId,
        versionId: payload.versionId,
        evaluationDate: new Date(payload.evaluationDate),
        evaluationContext: payload.evaluationContext || `Evaluation ${payload.evaluationId}`,
        datasetSize: payload.datasetSize,
        // Standard metrics
        accuracy: payload.results.metrics?.accuracy,
        precision: payload.results.metrics?.precision,
        recall: payload.results.metrics?.recall,
        f1Score: payload.results.metrics?.f1Score,
        auc: payload.results.metrics?.auc,
        rmse: payload.results.metrics?.rmse,
        mae: payload.results.metrics?.mae,
        // Custom metrics including bias and fairness
        customMetrics: {
          ...payload.results.customMetrics,
          ...payload.results.biasMetrics,
          ...payload.results.fairnessMetrics,
          overallScore: payload.results.overallScore ?? 0,
        },
      };

      // Record the metrics
      const metrics = await ModelMetricsService.recordMetrics(metricsData);

      logger.info('Successfully recorded metrics from evaluation', {
        metricsId: metrics.id,
        modelId: payload.modelId,
        evaluationId: payload.evaluationId,
      });
    } catch (error) {
      logger.error('Failed to handle evaluation.completed event', {
        error,
        eventId: event.id,
        evaluationId: payload.evaluationId,
        modelId: payload.modelId,
      });
      throw error;
    }
  }

  /**
   * Handle risk.identified event
   * Links identified risks to models and updates model metadata
   */
  async handleRiskIdentified(event: DomainEvent): Promise<void> {
    const payload = event.payload as RiskIdentifiedPayload;
    
    logger.info('Handling risk.identified event', {
      eventId: event.id,
      riskId: payload.riskId,
      relatedEntityType: payload.relatedEntityType,
      relatedEntityId: payload.relatedEntityId,
      severity: payload.severity,
    });

    try {
      // Only process risks related to models
      if (payload.relatedEntityType !== 'model') {
        logger.debug('Skipping risk event - not related to a model', {
          riskId: payload.riskId,
          relatedEntityType: payload.relatedEntityType,
        });
        return;
      }

      const modelId = payload.relatedEntityId;

      // Verify the model exists
      const model = await ModelService.getModel(modelId);
      if (!model) {
        logger.warn('Model not found for risk event', {
          modelId,
          riskId: payload.riskId,
        });
        return;
      }

      // Update model metadata with risk information
      const existingMetadata = model.metadata || {};
      const existingRisks = existingMetadata.risks || [];
      
      // Add new risk to the list (avoid duplicates)
      const riskExists = existingRisks.some(
        (r: { riskId: string }) => r.riskId === payload.riskId
      );

      if (!riskExists) {
        const updatedRisks = [
          ...existingRisks,
          {
            riskId: payload.riskId,
            title: payload.title,
            category: payload.category,
            severity: payload.severity,
            riskScore: payload.riskScore,
            identifiedAt: event.timestamp,
          },
        ];

        // Calculate overall risk level based on highest severity
        const riskLevels = { low: 1, medium: 2, high: 3, critical: 4 };
        const maxRiskLevel = Math.max(
          ...updatedRisks.map((r: { severity: keyof typeof riskLevels }) => 
            riskLevels[r.severity] || 0
          )
        );
        const overallRiskLevel = Object.entries(riskLevels).find(
          ([, level]) => level === maxRiskLevel
        )?.[0] || 'low';

        await ModelService.updateModel(modelId, {
          metadata: {
            ...existingMetadata,
            risks: updatedRisks,
            riskCount: updatedRisks.length,
            overallRiskLevel,
            lastRiskUpdate: event.timestamp,
          },
        });

        logger.info('Successfully linked risk to model', {
          modelId,
          riskId: payload.riskId,
          totalRisks: updatedRisks.length,
          overallRiskLevel,
        });
      } else {
        logger.debug('Risk already linked to model', {
          modelId,
          riskId: payload.riskId,
        });
      }
    } catch (error) {
      logger.error('Failed to handle risk.identified event', {
        error,
        eventId: event.id,
        riskId: payload.riskId,
      });
      throw error;
    }
  }

  /**
   * Generic event handler dispatcher
   * Routes events to appropriate handlers based on event type
   */
  async handleEvent(event: DomainEvent): Promise<void> {
    logger.info('Processing event', {
      eventId: event.id,
      type: event.type,
      source: event.source,
      timestamp: event.timestamp,
    });

    switch (event.type) {
      case 'evaluation.completed':
        await this.handleEvaluationCompleted(event);
        break;

      case 'risk.identified':
        await this.handleRiskIdentified(event);
        break;

      default:
        logger.debug('No handler for event type', { type: event.type });
    }
  }
}

// Export singleton instance
export const eventHandlerService = new EventHandlerService();
export default eventHandlerService;
