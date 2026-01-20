import logger from '../utils/logger';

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
  policyGaps?: Array<{
    area: string;
    description: string;
    recommendedPolicies: string[];
  }>;
}

/**
 * Event Handler Service
 * Handles incoming domain events and performs appropriate actions
 */
export class EventHandlerService {
  /**
   * Handle project.created event
   * Suggests relevant policies for new projects based on compliance frameworks
   */
  async handleProjectCreated(event: DomainEvent): Promise<void> {
    const payload = event.payload as ProjectCreatedPayload;

    logger.info('Handling project.created event', {
      eventId: event.id,
      projectId: payload.projectId,
      projectName: payload.name,
    });

    try {
      // Log policy suggestions based on compliance frameworks
      if (payload.complianceFrameworks && payload.complianceFrameworks.length > 0) {
        logger.info('Suggesting policies for project compliance frameworks', {
          projectId: payload.projectId,
          frameworks: payload.complianceFrameworks,
        });

        // In a real implementation, this would:
        // 1. Query policy templates for the specified frameworks
        // 2. Create policy assignments or recommendations
        // 3. Notify the project owner about recommended policies
        // 4. Potentially auto-assign mandatory policies

        for (const framework of payload.complianceFrameworks) {
          logger.info('Framework-specific policy recommendations', {
            projectId: payload.projectId,
            framework,
            action: 'suggest_policies',
          });
        }
      } else {
        logger.info('No compliance frameworks specified, suggesting general policies', {
          projectId: payload.projectId,
        });
      }

      logger.info('Successfully processed project.created event', {
        projectId: payload.projectId,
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
   * Handle assessment.completed event
   * Identifies policy gaps based on assessment results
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
      // Process policy gaps identified in the assessment
      if (payload.policyGaps && payload.policyGaps.length > 0) {
        logger.info('Processing policy gaps from assessment', {
          assessmentId: payload.assessmentId,
          projectId: payload.projectId,
          gapCount: payload.policyGaps.length,
        });

        for (const gap of payload.policyGaps) {
          logger.info('Policy gap identified', {
            assessmentId: payload.assessmentId,
            area: gap.area,
            description: gap.description,
            recommendedPolicies: gap.recommendedPolicies,
          });

          // In a real implementation, this would:
          // 1. Create policy gap records
          // 2. Suggest or auto-assign recommended policies
          // 3. Notify relevant stakeholders
          // 4. Track gap remediation status
        }
      }

      // Analyze questions for policy-related issues
      if (payload.questions && payload.questions.length > 0) {
        const policyRelatedQuestions = payload.questions.filter(
          (q) => q.riskLevel === 'high' || (q.score !== undefined && q.score < 50)
        );

        if (policyRelatedQuestions.length > 0) {
          logger.info('Identified policy-related issues from assessment questions', {
            assessmentId: payload.assessmentId,
            projectId: payload.projectId,
            issueCount: policyRelatedQuestions.length,
          });

          // In a real implementation, this would:
          // 1. Analyze questions to identify missing or inadequate policies
          // 2. Recommend policy updates or new policies
          // 3. Create policy review tasks
        }
      }

      // Analyze identified risks for policy implications
      if (payload.identifiedRisks && payload.identifiedRisks.length > 0) {
        const highSeverityRisks = payload.identifiedRisks.filter(
          (r) => r.severity === 'high' || r.severity === 'critical'
        );

        if (highSeverityRisks.length > 0) {
          logger.info('High severity risks require policy review', {
            assessmentId: payload.assessmentId,
            projectId: payload.projectId,
            riskCount: highSeverityRisks.length,
          });

          // In a real implementation, this would:
          // 1. Check if existing policies cover these risks
          // 2. Recommend policy updates or new policies
          // 3. Trigger policy review workflows
        }
      }

      logger.info('Successfully processed assessment.completed event', {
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
