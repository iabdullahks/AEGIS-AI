import { Request, Response } from 'express';
import { AssessmentService } from '../services/AssessmentService';
import { AssessmentStatus, ComplianceFramework } from '../types/project';
import logger from '../utils/logger';

export class AssessmentController {
  private assessmentService: AssessmentService;

  constructor() {
    this.assessmentService = new AssessmentService();
  }

  createAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const assessmentData = req.body;
      
      // Validate required fields
      if (!assessmentData.projectId || !assessmentData.framework) {
        res.status(400).json({ error: 'projectId and framework are required' });
        return;
      }

      // Validate framework
      if (!Object.values(ComplianceFramework).includes(assessmentData.framework)) {
        res.status(400).json({ error: 'Invalid compliance framework' });
        return;
      }

      const assessment = await this.assessmentService.createAssessment(assessmentData);
      
      res.status(201).json(assessment);
    } catch (error) {
      logger.error('Error in createAssessment controller', { error });
      res.status(500).json({ error: 'Failed to create assessment' });
    }
  };

  getAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const assessment = await this.assessmentService.getAssessment(id);
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in getAssessment controller', { error });
      res.status(500).json({ error: 'Failed to get assessment' });
    }
  };

  getProjectAssessments = async (req: Request, res: Response): Promise<void> => {
    try {
      const { projectId } = req.params;
      const { framework } = req.query;
      
      if (framework) {
        // Get specific assessment by framework
        if (!Object.values(ComplianceFramework).includes(framework as ComplianceFramework)) {
          res.status(400).json({ error: 'Invalid compliance framework' });
          return;
        }
        
        const assessment = await this.assessmentService.getAssessmentByFramework(
          projectId, 
          framework as ComplianceFramework
        );
        
        if (!assessment) {
          res.status(404).json({ error: 'Assessment not found for the specified framework' });
          return;
        }
        
        res.status(200).json(assessment);
      } else {
        // Get all assessments for the project
        const assessments = await this.assessmentService.getProjectAssessments(projectId);
        res.status(200).json(assessments);
      }
    } catch (error) {
      logger.error('Error in getProjectAssessments controller', { error });
      res.status(500).json({ error: 'Failed to get project assessments' });
    }
  };

  updateAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      // Validate framework if provided
      if (updates.framework && !Object.values(ComplianceFramework).includes(updates.framework)) {
        res.status(400).json({ error: 'Invalid compliance framework' });
        return;
      }

      // Validate status if provided
      if (updates.status && !Object.values(AssessmentStatus).includes(updates.status)) {
        res.status(400).json({ error: 'Invalid assessment status' });
        return;
      }
      
      const assessment = await this.assessmentService.updateAssessment(id, updates);
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in updateAssessment controller', { error });
      res.status(500).json({ error: 'Failed to update assessment' });
    }
  };

  deleteAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const deleted = await this.assessmentService.deleteAssessment(id);
      
      if (!deleted) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }
      
      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteAssessment controller', { error });
      res.status(500).json({ error: 'Failed to delete assessment' });
    }
  };

  updateAssessmentStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      if (!status) {
        res.status(400).json({ error: 'status is required' });
        return;
      }

      if (!Object.values(AssessmentStatus).includes(status)) {
        res.status(400).json({ error: 'Invalid assessment status' });
        return;
      }
      
      const assessment = await this.assessmentService.updateAssessmentStatus(id, status);
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in updateAssessmentStatus controller', { error });
      res.status(500).json({ error: 'Failed to update assessment status' });
    }
  };

  answerQuestion = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, questionId } = req.params;
      const { answer, generateAISuggestion } = req.body;
      
      if (!answer) {
        res.status(400).json({ error: 'answer is required' });
        return;
      }
      
      const assessment = await this.assessmentService.answerQuestion(
        id, 
        questionId, 
        answer,
        generateAISuggestion || false
      );
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment or question not found' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in answerQuestion controller', { error });
      res.status(500).json({ error: 'Failed to answer question' });
    }
  };

  generateAIAnswer = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, questionId } = req.params;
      
      const assessment = await this.assessmentService.generateAIAnswerForQuestion(id, questionId);
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment or question not found' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in generateAIAnswer controller', { error });
      res.status(500).json({ error: 'Failed to generate AI answer' });
    }
  };

  bulkAnswerQuestions = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { answers } = req.body;
      
      if (!answers || !Array.isArray(answers) || answers.length === 0) {
        res.status(400).json({ error: 'answers array is required' });
        return;
      }

      // Validate answer format
      for (const answer of answers) {
        if (!answer.questionId || !answer.answer) {
          res.status(400).json({ error: 'Each answer must have questionId and answer' });
          return;
        }
      }
      
      const assessment = await this.assessmentService.bulkAnswerQuestions(id, answers);
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in bulkAnswerQuestions controller', { error });
      res.status(500).json({ error: 'Failed to bulk answer questions' });
    }
  };

  getAssessmentProgress = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const progress = await this.assessmentService.getAssessmentProgress(id);
      
      if (!progress) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }
      
      res.status(200).json(progress);
    } catch (error) {
      logger.error('Error in getAssessmentProgress controller', { error });
      res.status(500).json({ error: 'Failed to get assessment progress' });
    }
  };

  getSupportedFrameworks = async (_req: Request, res: Response): Promise<void> => {
    try {
      const frameworks = Object.values(ComplianceFramework).map(framework => ({
        value: framework,
        label: this.getFrameworkLabel(framework),
        description: this.getFrameworkDescription(framework)
      }));
      
      res.status(200).json(frameworks);
    } catch (error) {
      logger.error('Error in getSupportedFrameworks controller', { error });
      res.status(500).json({ error: 'Failed to get supported frameworks' });
    }
  };

  getFrameworkQuestions = async (req: Request, res: Response): Promise<void> => {
    try {
      const { framework } = req.params;
      
      if (!Object.values(ComplianceFramework).includes(framework as ComplianceFramework)) {
        res.status(400).json({ error: 'Invalid compliance framework' });
        return;
      }

      // Create a temporary assessment to get default questions
      const tempAssessment = {
        projectId: 'temp',
        framework: framework as ComplianceFramework,
      };

      const assessment = await this.assessmentService.createAssessment(tempAssessment);
      
      // Return only the questions, then clean up the temporary assessment
      const questions = assessment.questions;
      await this.assessmentService.deleteAssessment(assessment.id);
      
      res.status(200).json(questions);
    } catch (error) {
      logger.error('Error in getFrameworkQuestions controller', { error });
      res.status(500).json({ error: 'Failed to get framework questions' });
    }
  };

  private getFrameworkLabel(framework: ComplianceFramework): string {
    switch (framework) {
      case ComplianceFramework.EU_AI_ACT:
        return 'EU AI Act';
      case ComplianceFramework.ISO_42001:
        return 'ISO 42001 - AI Management System';
      case ComplianceFramework.NIST_AI_RMF:
        return 'NIST AI Risk Management Framework';
      case ComplianceFramework.ISO_27001:
        return 'ISO 27001 - Information Security';
      default:
        return framework;
    }
  }

  private getFrameworkDescription(framework: ComplianceFramework): string {
    switch (framework) {
      case ComplianceFramework.EU_AI_ACT:
        return 'European Union regulation on artificial intelligence systems';
      case ComplianceFramework.ISO_42001:
        return 'International standard for AI management systems';
      case ComplianceFramework.NIST_AI_RMF:
        return 'Framework for managing AI risks developed by NIST';
      case ComplianceFramework.ISO_27001:
        return 'International standard for information security management';
      default:
        return 'Compliance framework for AI governance';
    }
  }
}