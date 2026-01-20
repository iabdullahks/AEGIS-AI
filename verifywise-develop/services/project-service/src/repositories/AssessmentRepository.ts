import { AssessmentModel } from '../models/Assessment';
import { Assessment, AssessmentStatus, ComplianceFramework, AssessmentQuestion } from '../types/project';

export class AssessmentRepository {
  async create(assessmentData: Partial<Assessment>): Promise<Assessment> {
    const assessment = await AssessmentModel.create(assessmentData as any);
    return assessment.toJSON() as Assessment;
  }

  async findById(id: string): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findByPk(id);
    return assessment ? (assessment.toJSON() as Assessment) : null;
  }

  async findByProjectId(projectId: string): Promise<Assessment[]> {
    const assessments = await AssessmentModel.findAll({
      where: { projectId },
      order: [['createdAt', 'DESC']],
    });
    return assessments.map(a => a.toJSON() as Assessment);
  }

  async findByFramework(projectId: string, framework: ComplianceFramework): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findOne({
      where: { projectId, framework },
    });
    return assessment ? (assessment.toJSON() as Assessment) : null;
  }

  async update(id: string, updates: Partial<Assessment>): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findByPk(id);
    
    if (!assessment) {
      return null;
    }

    await assessment.update(updates);
    return assessment.toJSON() as Assessment;
  }

  async delete(id: string): Promise<boolean> {
    const result = await AssessmentModel.destroy({
      where: { id },
    });
    
    return result > 0;
  }

  async updateStatus(id: string, status: AssessmentStatus): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findByPk(id);
    
    if (!assessment) {
      return null;
    }

    await assessment.update({ status });
    return assessment.toJSON() as Assessment;
  }

  async updateQuestions(id: string, questions: AssessmentQuestion[]): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findByPk(id);
    
    if (!assessment) {
      return null;
    }

    // Calculate completion percentage
    const answeredQuestions = questions.filter(q => q.status === 'answered' || q.status === 'reviewed').length;
    const completionPercentage = questions.length > 0 
      ? Math.round((answeredQuestions / questions.length) * 100) 
      : 0;

    await assessment.update({ 
      questions,
      completionPercentage,
    });
    
    return assessment.toJSON() as Assessment;
  }

  async updateCompletionPercentage(id: string): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findByPk(id);
    
    if (!assessment) {
      return null;
    }

    const questions = assessment.questions;
    const answeredQuestions = questions.filter(q => q.status === 'answered' || q.status === 'reviewed').length;
    const completionPercentage = questions.length > 0 
      ? Math.round((answeredQuestions / questions.length) * 100) 
      : 0;

    await assessment.update({ completionPercentage });
    return assessment.toJSON() as Assessment;
  }

  async answerQuestion(
    id: string, 
    questionId: string, 
    answer: string, 
    aiSuggestedAnswer?: string
  ): Promise<Assessment | null> {
    const assessment = await AssessmentModel.findByPk(id);
    
    if (!assessment) {
      return null;
    }

    const questions = assessment.questions.map(q => {
      if (q.id === questionId) {
        return {
          ...q,
          answer,
          aiSuggestedAnswer: aiSuggestedAnswer || q.aiSuggestedAnswer,
          status: 'answered' as const,
        };
      }
      return q;
    });

    // Calculate completion percentage
    const answeredQuestions = questions.filter(q => q.status === 'answered' || q.status === 'reviewed').length;
    const completionPercentage = questions.length > 0 
      ? Math.round((answeredQuestions / questions.length) * 100) 
      : 0;

    await assessment.update({ 
      questions,
      completionPercentage,
    });
    
    return assessment.toJSON() as Assessment;
  }
}
