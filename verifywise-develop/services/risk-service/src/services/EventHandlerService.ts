import logger from '../utils/logger';
import RiskService from './RiskService';
import { RiskCreationAttributes } from '../types/risk';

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
 * Project Created Event Payload
 * Payload structure for project.created events from Project Service
 */
export interface ProjectCreatedPayload {
  projectId: string;
  name: string;
  description?: string;
  ownerId: string;
  complianceFrameworks?: string[];
  startDate?: string;
  endDate?: string;
}

/**
 * Model Registered Event Payload
 * Payload structure for model.registered events from Model Service
 */
export interface ModelRegisteredPayload {
  modelId: string;
  name: string;
  description?: string;
  type: string;
  framework?: string;
  version?: string;
  ownerId: string;
  projectId?: string;
  trainingData?: string;
  parameters?: Record<string, any>;
}

/**
 * Assessment Completed Event Payload
 * Payload structure for assessment.completed events from Project Service
 */
export interface AssessmentCompletedPayload {
  assessmentId: string;
  projectId: string;
  framework: string;
  status: string;
  completionPercentage: number;
  questions?: Array<{
    id: string;
    question: string;
    answer?: string;
    score?: number;
    riskLevel?: string;
  }>;
  identifiedRisks?: Array<{
    title: string;
    description: string;
    category: string;
    severity: string;
  }>;
}

/**
 * Event Handler Service
 * Handles incoming domain events and performs appropriate actions
 */
export class EventHandlerService {
  /**
   * Handle project.created event
   * Performs initial risk assessment for new projects
   */
  async handleProjectCreated(event: DomainEvent): Promise<void> {
    const payload = event.payload as ProjectCreatedPayload;

    logger.info('Handling project.created event', {
      eventId: event.id,
      projectId: payload.projectId,
      projectName: payload.name,
    });

    try {
      // Create initial project risks based on compliance frameworks
      const initialRisks: RiskCreationAttributes[] = [];

      // Add generic project risks
      initialRisks.push({
        title: 'Project Scope Risk',
        description: `Initial risk assessment for project: ${payload.name}. Scope may change during project lifecycle.`,
        category: 'project',
        severity: 'medium',
        likelihood: 'possible',
        riskScore: 50,
        status: 'identified',
        ownerId: payload.ownerId,
        relatedEntityType: 'project',
        relatedEntityId: payload.projectId,
      });

      // Add compliance-specific risks if frameworks are specified
      if (payload.complianceFrameworks && payload.complianceFrameworks.length > 0) {
        for (const framework of payload.complianceFrameworks) {
          initialRisks.push({
            title: `${framework} Compliance Risk`,
            description: `Compliance risk for ${framework} framework. Requires ongoing monitoring and assessment.`,
            category: 'compliance',
            severity: 'high',
            likelihood: 'likely',
            riskScore: 75,
            status: 'identified',
            ownerId: payload.ownerId,
            relatedEntityType: 'project',
            relatedEntityId: payload.projectId,
          });
        }
      }

      // Create the risks
      for (const riskData of initialRisks) {
        await RiskService.createRisk(riskData);
        logger.info('Created initial project risk', {
          projectId: payload.projectId,
          riskTitle: riskData.title,
        });
      }

      logger.info('Successfully assessed risks for new project', {
        projectId: payload.projectId,
        risksCreated: initialRisks.length,
      });
    } catch (error) {
      logger.error('Failed to handle project.created event', {
        error,
        eventId: event.id,
        projectId: payload.projectId,
      });
      throw error;
    }
  }

  /**
   * Handle model.registered event
   * Performs initial risk assessment for new models
   */
  async handleModelRegistered(event: DomainEvent): Promise<void> {
    const payload = event.payload as ModelRegisteredPayload;

    logger.info('Handling model.registered event', {
      eventId: event.id,
      modelId: payload.modelId,
      modelName: payload.name,
      modelType: payload.type,
    });

    try {
      // Create initial model risks
      const initialRisks: RiskCreationAttributes[] = [];

      // Add generic model risks
      initialRisks.push({
        title: 'Model Performance Risk',
        description: `Performance risk for model: ${payload.name}. Model accuracy and reliability need to be validated.`,
        category: 'model',
        severity: 'medium',
        likelihood: 'possible',
        riskScore: 50,
        status: 'identified',
        ownerId: payload.ownerId,
        relatedEntityType: 'model',
        relatedEntityId: payload.modelId,
      });

      // Add bias and fairness risk
      initialRisks.push({
        title: 'Model Bias and Fairness Risk',
        description: `Bias and fairness risk for model: ${payload.name}. Model needs to be evaluated for potential biases.`,
        category: 'bias',
        severity: 'high',
        likelihood: 'possible',
        riskScore: 60,
        status: 'identified',
        ownerId: payload.ownerId,
        relatedEntityType: 'model',
        relatedEntityId: payload.modelId,
      });

      // Add data quality risk if training data is specified
      if (payload.trainingData) {
        initialRisks.push({
          title: 'Training Data Quality Risk',
          description: `Data quality risk for model: ${payload.name}. Training data quality and representativeness need validation.`,
          category: 'data',
          severity: 'medium',
          likelihood: 'likely',
          riskScore: 65,
          status: 'identified',
          ownerId: payload.ownerId,
          relatedEntityType: 'model',
          relatedEntityId: payload.modelId,
        });
      }

      // Create the risks
      for (const riskData of initialRisks) {
        await RiskService.createRisk(riskData);
        logger.info('Created initial model risk', {
          modelId: payload.modelId,
          riskTitle: riskData.title,
        });
      }

      logger.info('Successfully assessed risks for new model', {
        modelId: payload.modelId,
        risksCreated: initialRisks.length,
      });
    } catch (error) {
      logger.error('Failed to handle model.registered event', {
        error,
        eventId: event.id,
        modelId: payload.modelId,
      });
      throw error;
    }
  }

  /**
   * Handle assessment.completed event
   * Identifies compliance risks based on assessment results
   */
  async handleAssessmentCompleted(event: DomainEvent): Promise<void> {
    const payload = event.payload as AssessmentCompletedPayload;

    logger.info('Handling assessment.completed event', {
      eventId: event.id,
      assessmentId: payload.assessmentId,
      projectId: payload.projectId,
      framework: payload.framework,
      completionPercentage: payload.completionPercentage,
    });

    try {
      // Process identified risks from the assessment
      if (payload.identifiedRisks && payload.identifiedRisks.length > 0) {
        for (const identifiedRisk of payload.identifiedRisks) {
          const riskData: RiskCreationAttributes = {
            title: identifiedRisk.title,
            description: identifiedRisk.description,
            category: identifiedRisk.category,
            severity: identifiedRisk.severity as any,
            likelihood: 'possible', // Default likelihood
            riskScore: this.calculateRiskScore(identifiedRisk.severity as any, 'possible'),
            status: 'identified',
            ownerId: event.metadata?.userId || 'system',
            relatedEntityType: 'project',
            relatedEntityId: payload.projectId,
          };

          await RiskService.createRisk(riskData);
          logger.info('Created compliance risk from assessment', {
            assessmentId: payload.assessmentId,
            riskTitle: riskData.title,
          });
        }
      }

      // Analyze questions for potential risks
      if (payload.questions && payload.questions.length > 0) {
        const highRiskQuestions = payload.questions.filter(
          (q) => q.riskLevel === 'high' || q.score !== undefined && q.score < 50
        );

        for (const question of highRiskQuestions) {
          const riskData: RiskCreationAttributes = {
            title: `${payload.framework} Assessment Risk: ${question.question.substring(0, 50)}...`,
            description: `Risk identified from assessment question: ${question.question}. Answer: ${question.answer || 'Not answered'}`,
            category: 'compliance',
            severity: question.riskLevel === 'high' ? 'high' : 'medium',
            likelihood: 'likely',
            riskScore: question.score ? 100 - question.score : 70,
            status: 'identified',
            ownerId: event.metadata?.userId || 'system',
            relatedEntityType: 'project',
            relatedEntityId: payload.projectId,
          };

          await RiskService.createRisk(riskData);
          logger.info('Created risk from assessment question', {
            assessmentId: payload.assessmentId,
            questionId: question.id,
          });
        }
      }

      logger.info('Successfully processed assessment completion', {
        assessmentId: payload.assessmentId,
        projectId: payload.projectId,
      });
    } catch (error) {
      logger.error('Failed to handle assessment.completed event', {
        error,
        eventId: event.id,
        assessmentId: payload.assessmentId,
      });
      throw error;
    }
  }

  /**
   * Calculate risk score based on severity and likelihood
   */
  private calculateRiskScore(
    severity: 'low' | 'medium' | 'high' | 'critical',
    likelihood: 'rare' | 'unlikely' | 'possible' | 'likely' | 'almost_certain'
  ): number {
    const severityScores = { low: 1, medium: 2, high: 3, critical: 4 };
    const likelihoodScores = {
      rare: 1,
      unlikely: 2,
      possible: 3,
      likely: 4,
      almost_certain: 5,
    };

    const severityScore = severityScores[severity] || 2;
    const likelihoodScore = likelihoodScores[likelihood] || 3;

    // Risk score = (severity * likelihood) * 5 (to scale to 0-100)
    return severityScore * likelihoodScore * 5;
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
      case 'project.created':
        await this.handleProjectCreated(event);
        break;

      case 'model.registered':
        await this.handleModelRegistered(event);
        break;

      case 'assessment.completed':
        await this.handleAssessmentCompleted(event);
        break;

      default:
        logger.debug('No handler for event type', { type: event.type });
    }
  }
}

// Export singleton instance
export const eventHandlerService = new EventHandlerService();
export default eventHandlerService;
