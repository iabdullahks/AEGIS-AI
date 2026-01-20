import { AssessmentRepository } from '../repositories/AssessmentRepository';
import { Assessment, AssessmentStatus, ComplianceFramework, AssessmentQuestion } from '../types/project';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';
import { EventTypes, AssessmentCreatedPayload, AssessmentCompletedPayload } from '../types/events';

export class AssessmentService {
  private assessmentRepository: AssessmentRepository;

  constructor() {
    this.assessmentRepository = new AssessmentRepository();
  }

  async createAssessment(assessmentData: Partial<Assessment>): Promise<Assessment> {
    try {
      logger.info('Creating new assessment', { 
        projectId: assessmentData.projectId, 
        framework: assessmentData.framework 
      });

      // Set default values
      const assessment = await this.assessmentRepository.create({
        ...assessmentData,
        status: assessmentData.status || AssessmentStatus.NOT_STARTED,
        completionPercentage: 0,
        questions: assessmentData.questions || this.getDefaultQuestions(assessmentData.framework!),
      });

      // Publish assessment created event
      const eventPayload: AssessmentCreatedPayload = {
        assessmentId: assessment.id,
        projectId: assessment.projectId,
        name: `${assessment.framework} Assessment`, // Generate name from framework
        framework: assessment.framework,
        createdBy: 'system', // In real implementation, get from request context
        createdAt: assessment.createdAt,
      };

      await eventPublisher.publish(EventTypes.ASSESSMENT_CREATED, eventPayload);

      logger.info('Assessment created successfully', { assessmentId: assessment.id });
      return assessment;
    } catch (error) {
      logger.error('Failed to create assessment', { error });
      throw error;
    }
  }

  async getAssessment(id: string): Promise<Assessment | null> {
    try {
      const assessment = await this.assessmentRepository.findById(id);
      
      if (!assessment) {
        logger.warn('Assessment not found', { assessmentId: id });
      }
      
      return assessment;
    } catch (error) {
      logger.error('Failed to get assessment', { assessmentId: id, error });
      throw error;
    }
  }

  async getProjectAssessments(projectId: string): Promise<Assessment[]> {
    try {
      const assessments = await this.assessmentRepository.findByProjectId(projectId);
      return assessments;
    } catch (error) {
      logger.error('Failed to get project assessments', { projectId, error });
      throw error;
    }
  }

  async getAssessmentByFramework(projectId: string, framework: ComplianceFramework): Promise<Assessment | null> {
    try {
      const assessment = await this.assessmentRepository.findByFramework(projectId, framework);
      return assessment;
    } catch (error) {
      logger.error('Failed to get assessment by framework', { projectId, framework, error });
      throw error;
    }
  }

  async updateAssessment(id: string, updates: Partial<Assessment>): Promise<Assessment | null> {
    try {
      logger.info('Updating assessment', { assessmentId: id });

      const assessment = await this.assessmentRepository.update(id, updates);
      
      if (!assessment) {
        logger.warn('Assessment not found for update', { assessmentId: id });
        return null;
      }

      logger.info('Assessment updated successfully', { assessmentId: id });
      return assessment;
    } catch (error) {
      logger.error('Failed to update assessment', { assessmentId: id, error });
      throw error;
    }
  }

  async deleteAssessment(id: string): Promise<boolean> {
    try {
      logger.info('Deleting assessment', { assessmentId: id });

      const deleted = await this.assessmentRepository.delete(id);
      
      if (!deleted) {
        logger.warn('Assessment not found for deletion', { assessmentId: id });
        return false;
      }

      logger.info('Assessment deleted successfully', { assessmentId: id });
      return true;
    } catch (error) {
      logger.error('Failed to delete assessment', { assessmentId: id, error });
      throw error;
    }
  }

  async updateAssessmentStatus(id: string, status: AssessmentStatus): Promise<Assessment | null> {
    try {
      logger.info('Updating assessment status', { assessmentId: id, status });

      const assessment = await this.assessmentRepository.updateStatus(id, status);
      
      if (!assessment) {
        logger.warn('Assessment not found for status update', { assessmentId: id });
        return null;
      }

      // Publish assessment completed event if status is completed
      if (status === AssessmentStatus.COMPLETED) {
        const eventPayload: AssessmentCompletedPayload = {
          assessmentId: assessment.id,
          projectId: assessment.projectId,
          name: `${assessment.framework} Assessment`, // Generate name from framework
          framework: assessment.framework,
          completedBy: 'system', // In real implementation, get from request context
          completedAt: new Date(),
          score: assessment.completionPercentage,
        };

        await eventPublisher.publish(EventTypes.ASSESSMENT_COMPLETED, eventPayload);
      }

      logger.info('Assessment status updated successfully', { assessmentId: id, status });
      return assessment;
    } catch (error) {
      logger.error('Failed to update assessment status', { assessmentId: id, error });
      throw error;
    }
  }

  async answerQuestion(
    assessmentId: string, 
    questionId: string, 
    answer: string,
    generateAISuggestion: boolean = false
  ): Promise<Assessment | null> {
    try {
      logger.info('Answering assessment question', { assessmentId, questionId });

      let aiSuggestedAnswer: string | undefined;
      
      if (generateAISuggestion) {
        aiSuggestedAnswer = await this.generateAIAnswer(assessmentId, questionId, answer);
      }

      const assessment = await this.assessmentRepository.answerQuestion(
        assessmentId, 
        questionId, 
        answer, 
        aiSuggestedAnswer
      );
      
      if (!assessment) {
        logger.warn('Assessment not found for question answer', { assessmentId });
        return null;
      }

      // Update assessment status if all questions are answered
      if (assessment.completionPercentage === 100 && assessment.status === AssessmentStatus.NOT_STARTED) {
        await this.assessmentRepository.updateStatus(assessmentId, AssessmentStatus.COMPLETED);
      } else if (assessment.completionPercentage > 0 && assessment.status === AssessmentStatus.NOT_STARTED) {
        await this.assessmentRepository.updateStatus(assessmentId, AssessmentStatus.IN_PROGRESS);
      }

      logger.info('Assessment question answered successfully', { assessmentId, questionId });
      return assessment;
    } catch (error) {
      logger.error('Failed to answer assessment question', { assessmentId, questionId, error });
      throw error;
    }
  }

  async generateAIAnswerForQuestion(assessmentId: string, questionId: string): Promise<Assessment | null> {
    try {
      logger.info('Generating AI answer for question', { assessmentId, questionId });

      const assessment = await this.assessmentRepository.findById(assessmentId);
      if (!assessment) {
        logger.warn('Assessment not found for AI answer generation', { assessmentId });
        return null;
      }

      const question = assessment.questions.find(q => q.id === questionId);
      if (!question) {
        logger.warn('Question not found for AI answer generation', { assessmentId, questionId });
        return null;
      }

      const aiSuggestedAnswer = await this.generateAIAnswer(assessmentId, questionId, question.answer || '');

      const updatedQuestions = assessment.questions.map(q => {
        if (q.id === questionId) {
          return {
            ...q,
            aiSuggestedAnswer,
          };
        }
        return q;
      });

      const updatedAssessment = await this.assessmentRepository.updateQuestions(assessmentId, updatedQuestions);
      
      logger.info('AI answer generated successfully', { assessmentId, questionId });
      return updatedAssessment;
    } catch (error) {
      logger.error('Failed to generate AI answer', { assessmentId, questionId, error });
      throw error;
    }
  }

  async bulkAnswerQuestions(
    assessmentId: string, 
    answers: { questionId: string; answer: string }[]
  ): Promise<Assessment | null> {
    try {
      logger.info('Bulk answering assessment questions', { assessmentId, count: answers.length });

      const assessment = await this.assessmentRepository.findById(assessmentId);
      if (!assessment) {
        logger.warn('Assessment not found for bulk answer', { assessmentId });
        return null;
      }

      const updatedQuestions = assessment.questions.map(q => {
        const answerData = answers.find(a => a.questionId === q.id);
        if (answerData) {
          return {
            ...q,
            answer: answerData.answer,
            status: 'answered' as const,
          };
        }
        return q;
      });

      const updatedAssessment = await this.assessmentRepository.updateQuestions(assessmentId, updatedQuestions);
      
      // Update assessment status based on completion
      if (updatedAssessment && updatedAssessment.completionPercentage === 100) {
        await this.assessmentRepository.updateStatus(assessmentId, AssessmentStatus.COMPLETED);
      } else if (updatedAssessment && updatedAssessment.completionPercentage > 0) {
        await this.assessmentRepository.updateStatus(assessmentId, AssessmentStatus.IN_PROGRESS);
      }

      logger.info('Bulk answer completed successfully', { assessmentId });
      return updatedAssessment;
    } catch (error) {
      logger.error('Failed to bulk answer questions', { assessmentId, error });
      throw error;
    }
  }

  async getAssessmentProgress(assessmentId: string): Promise<{
    assessmentId: string;
    framework: ComplianceFramework;
    status: AssessmentStatus;
    completionPercentage: number;
    totalQuestions: number;
    answeredQuestions: number;
    reviewedQuestions: number;
  } | null> {
    try {
      const assessment = await this.assessmentRepository.findById(assessmentId);
      if (!assessment) {
        return null;
      }

      const totalQuestions = assessment.questions.length;
      const answeredQuestions = assessment.questions.filter(q => q.status === 'answered' || q.status === 'reviewed').length;
      const reviewedQuestions = assessment.questions.filter(q => q.status === 'reviewed').length;

      return {
        assessmentId: assessment.id,
        framework: assessment.framework,
        status: assessment.status,
        completionPercentage: assessment.completionPercentage,
        totalQuestions,
        answeredQuestions,
        reviewedQuestions,
      };
    } catch (error) {
      logger.error('Failed to get assessment progress', { assessmentId, error });
      throw error;
    }
  }

  private async generateAIAnswer(assessmentId: string, questionId: string, currentAnswer: string): Promise<string> {
    try {
      // This is a placeholder for AI answer generation
      // In a real implementation, this would call an AI service or LLM API
      // For now, we'll return a mock AI-generated answer
      
      const assessment = await this.assessmentRepository.findById(assessmentId);
      if (!assessment) {
        throw new Error('Assessment not found');
      }

      const question = assessment.questions.find(q => q.id === questionId);
      if (!question) {
        throw new Error('Question not found');
      }

      // Mock AI response based on framework and question
      const frameworkContext = this.getFrameworkContext(assessment.framework);
      const aiAnswer = this.generateMockAIAnswer(question.question, currentAnswer, frameworkContext);

      logger.info('AI answer generated', { assessmentId, questionId, framework: assessment.framework });
      return aiAnswer;
    } catch (error) {
      logger.error('Failed to generate AI answer', { assessmentId, questionId, error });
      // Return a fallback message if AI generation fails
      return 'AI suggestion temporarily unavailable. Please provide your own answer.';
    }
  }

  private generateMockAIAnswer(_question: string, _currentAnswer: string, frameworkContext: string): string {
    // This is a mock implementation
    // In production, this would integrate with an actual AI service
    const suggestions = [
      `Based on ${frameworkContext} requirements, consider implementing comprehensive documentation and regular reviews.`,
      `For compliance with ${frameworkContext}, ensure proper risk assessment procedures are in place.`,
      `According to ${frameworkContext} guidelines, establish clear governance structures and accountability measures.`,
      `To meet ${frameworkContext} standards, implement continuous monitoring and improvement processes.`,
      `Following ${frameworkContext} best practices, ensure stakeholder engagement and transparent communication.`,
    ];

    // Simple logic to select a relevant suggestion
    const randomIndex = Math.floor(Math.random() * suggestions.length);
    return suggestions[randomIndex];
  }

  private getFrameworkContext(framework: ComplianceFramework): string {
    switch (framework) {
      case ComplianceFramework.EU_AI_ACT:
        return 'EU AI Act';
      case ComplianceFramework.ISO_42001:
        return 'ISO 42001';
      case ComplianceFramework.NIST_AI_RMF:
        return 'NIST AI RMF';
      case ComplianceFramework.ISO_27001:
        return 'ISO 27001';
      default:
        return 'compliance framework';
    }
  }

  private getDefaultQuestions(framework: ComplianceFramework): AssessmentQuestion[] {
    // Return framework-specific default questions
    switch (framework) {
      case ComplianceFramework.EU_AI_ACT:
        return this.getEUAIActQuestions();
      case ComplianceFramework.ISO_42001:
        return this.getISO42001Questions();
      case ComplianceFramework.NIST_AI_RMF:
        return this.getNISTAIRMFQuestions();
      case ComplianceFramework.ISO_27001:
        return this.getISO27001Questions();
      default:
        return [];
    }
  }

  private getEUAIActQuestions(): AssessmentQuestion[] {
    return [
      {
        id: 'eu-ai-1',
        question: 'What is the intended purpose and scope of your AI system?',
        status: 'unanswered',
        category: 'System Definition'
      },
      {
        id: 'eu-ai-2',
        question: 'What risk category does your AI system fall under according to the EU AI Act?',
        status: 'unanswered',
        category: 'Risk Assessment'
      },
      {
        id: 'eu-ai-3',
        question: 'What measures have been implemented to ensure human oversight?',
        status: 'unanswered',
        category: 'Human Oversight'
      },
      {
        id: 'eu-ai-4',
        question: 'How do you ensure accuracy, robustness, and cybersecurity of your AI system?',
        status: 'unanswered',
        category: 'Technical Requirements'
      },
      {
        id: 'eu-ai-5',
        question: 'What transparency and information requirements have been implemented?',
        status: 'unanswered',
        category: 'Transparency'
      }
    ];
  }

  private getISO42001Questions(): AssessmentQuestion[] {
    return [
      {
        id: 'iso-42001-1',
        question: 'How is AI governance integrated into your organizational structure?',
        status: 'unanswered',
        category: 'Governance'
      },
      {
        id: 'iso-42001-2',
        question: 'What AI risk management processes are in place?',
        status: 'unanswered',
        category: 'Risk Management'
      },
      {
        id: 'iso-42001-3',
        question: 'How do you ensure data quality and management for AI systems?',
        status: 'unanswered',
        category: 'Data Management'
      },
      {
        id: 'iso-42001-4',
        question: 'What AI lifecycle management processes have been established?',
        status: 'unanswered',
        category: 'Lifecycle Management'
      },
      {
        id: 'iso-42001-5',
        question: 'How do you monitor and evaluate AI system performance?',
        status: 'unanswered',
        category: 'Performance Monitoring'
      }
    ];
  }

  private getNISTAIRMFQuestions(): AssessmentQuestion[] {
    return [
      {
        id: 'nist-ai-1',
        question: 'How do you govern AI risks and opportunities?',
        status: 'unanswered',
        category: 'Govern'
      },
      {
        id: 'nist-ai-2',
        question: 'What processes are in place to map AI risks?',
        status: 'unanswered',
        category: 'Map'
      },
      {
        id: 'nist-ai-3',
        question: 'How do you measure AI system performance and risks?',
        status: 'unanswered',
        category: 'Measure'
      },
      {
        id: 'nist-ai-4',
        question: 'What risk management strategies have been implemented?',
        status: 'unanswered',
        category: 'Manage'
      }
    ];
  }

  private getISO27001Questions(): AssessmentQuestion[] {
    return [
      {
        id: 'iso-27001-1',
        question: 'How is information security governance established for AI systems?',
        status: 'unanswered',
        category: 'Information Security Policy'
      },
      {
        id: 'iso-27001-2',
        question: 'What risk assessment processes are applied to AI-related information assets?',
        status: 'unanswered',
        category: 'Risk Management'
      },
      {
        id: 'iso-27001-3',
        question: 'How do you ensure secure development and deployment of AI systems?',
        status: 'unanswered',
        category: 'System Security'
      },
      {
        id: 'iso-27001-4',
        question: 'What access controls are implemented for AI systems and data?',
        status: 'unanswered',
        category: 'Access Control'
      },
      {
        id: 'iso-27001-5',
        question: 'How do you monitor and respond to AI-related security incidents?',
        status: 'unanswered',
        category: 'Incident Management'
      }
    ];
  }
}