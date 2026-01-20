import { AssessmentService } from '../services/AssessmentService';
import { AssessmentRepository } from '../repositories/AssessmentRepository';
import { Assessment, AssessmentStatus, ComplianceFramework } from '../types/project';

// Mock the repository
jest.mock('../repositories/AssessmentRepository');
const MockedAssessmentRepository = AssessmentRepository as jest.MockedClass<typeof AssessmentRepository>;

describe('Assessment Management Unit Tests', () => {
  let assessmentService: AssessmentService;
  let mockAssessmentRepository: jest.Mocked<AssessmentRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    assessmentService = new AssessmentService();
    mockAssessmentRepository = new MockedAssessmentRepository() as jest.Mocked<AssessmentRepository>;
    (assessmentService as any).assessmentRepository = mockAssessmentRepository;
  });

  describe('Assessment CRUD Operations', () => {
    describe('createAssessment', () => {
      it('should create an assessment with default values', async () => {
        const assessmentData = {
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
        };

        const expectedAssessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.NOT_STARTED,
          completionPercentage: 0,
          questions: [
            {
              id: 'eu-ai-1',
              question: 'What is the intended purpose and scope of your AI system?',
              status: 'unanswered',
              category: 'System Definition'
            }
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.create.mockResolvedValue(expectedAssessment);

        const result = await assessmentService.createAssessment(assessmentData);

        expect(mockAssessmentRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({
            projectId: 'project1',
            framework: ComplianceFramework.EU_AI_ACT,
            status: AssessmentStatus.NOT_STARTED,
            completionPercentage: 0,
            questions: expect.any(Array),
          })
        );
        expect(result).toEqual(expectedAssessment);
      });

      it('should create assessment with provided status', async () => {
        const assessmentData = {
          projectId: 'project1',
          framework: ComplianceFramework.ISO_42001,
          status: AssessmentStatus.IN_PROGRESS,
        };

        const expectedAssessment: Assessment = {
          id: '1',
          ...assessmentData,
          completionPercentage: 0,
          questions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.create.mockResolvedValue(expectedAssessment);

        const result = await assessmentService.createAssessment(assessmentData);

        expect(mockAssessmentRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({
            status: AssessmentStatus.IN_PROGRESS,
          })
        );
        expect(result).toEqual(expectedAssessment);
      });
    });

    describe('getAssessment', () => {
      it('should return an assessment when found', async () => {
        const assessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.NOT_STARTED,
          completionPercentage: 0,
          questions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.findById.mockResolvedValue(assessment);

        const result = await assessmentService.getAssessment('1');

        expect(mockAssessmentRepository.findById).toHaveBeenCalledWith('1');
        expect(result).toEqual(assessment);
      });

      it('should return null when assessment not found', async () => {
        mockAssessmentRepository.findById.mockResolvedValue(null);

        const result = await assessmentService.getAssessment('nonexistent');

        expect(mockAssessmentRepository.findById).toHaveBeenCalledWith('nonexistent');
        expect(result).toBeNull();
      });
    });

    describe('updateAssessment', () => {
      it('should update an assessment successfully', async () => {
        const updates = { status: AssessmentStatus.IN_PROGRESS };
        const updatedAssessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.IN_PROGRESS,
          completionPercentage: 0,
          questions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.update.mockResolvedValue(updatedAssessment);

        const result = await assessmentService.updateAssessment('1', updates);

        expect(mockAssessmentRepository.update).toHaveBeenCalledWith('1', updates);
        expect(result).toEqual(updatedAssessment);
      });

      it('should return null when assessment not found', async () => {
        const updates = { status: AssessmentStatus.IN_PROGRESS };

        mockAssessmentRepository.update.mockResolvedValue(null);

        const result = await assessmentService.updateAssessment('nonexistent', updates);

        expect(mockAssessmentRepository.update).toHaveBeenCalledWith('nonexistent', updates);
        expect(result).toBeNull();
      });
    });

    describe('deleteAssessment', () => {
      it('should delete an assessment successfully', async () => {
        mockAssessmentRepository.delete.mockResolvedValue(true);

        const result = await assessmentService.deleteAssessment('1');

        expect(mockAssessmentRepository.delete).toHaveBeenCalledWith('1');
        expect(result).toBe(true);
      });

      it('should return false when assessment not found', async () => {
        mockAssessmentRepository.delete.mockResolvedValue(false);

        const result = await assessmentService.deleteAssessment('nonexistent');

        expect(mockAssessmentRepository.delete).toHaveBeenCalledWith('nonexistent');
        expect(result).toBe(false);
      });
    });
  });

  describe('Question Management', () => {
    describe('answerQuestion', () => {
      it('should answer a question successfully', async () => {
        const assessmentWithAnswer: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.IN_PROGRESS,
          completionPercentage: 50,
          questions: [
            {
              id: 'q1',
              question: 'Test question?',
              answer: 'Test answer',
              status: 'answered',
            }
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.answerQuestion.mockResolvedValue(assessmentWithAnswer);

        const result = await assessmentService.answerQuestion('1', 'q1', 'Test answer');

        expect(mockAssessmentRepository.answerQuestion).toHaveBeenCalledWith('1', 'q1', 'Test answer', undefined);
        expect(result).toEqual(assessmentWithAnswer);
      });

      it('should generate AI suggestion when requested', async () => {
        const assessmentWithAI: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.IN_PROGRESS,
          completionPercentage: 50,
          questions: [
            {
              id: 'q1',
              question: 'Test question?',
              answer: 'Test answer',
              aiSuggestedAnswer: 'AI suggested answer',
              status: 'answered',
            }
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.answerQuestion.mockResolvedValue(assessmentWithAI);

        const result = await assessmentService.answerQuestion('1', 'q1', 'Test answer', true);

        expect(mockAssessmentRepository.answerQuestion).toHaveBeenCalledWith('1', 'q1', 'Test answer', expect.any(String));
        expect(result).toEqual(assessmentWithAI);
      });
    });

    describe('bulkAnswerQuestions', () => {
      it('should answer multiple questions successfully', async () => {
        const assessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.NOT_STARTED,
          completionPercentage: 0,
          questions: [
            { id: 'q1', question: 'Question 1?', status: 'unanswered' },
            { id: 'q2', question: 'Question 2?', status: 'unanswered' },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const updatedAssessment: Assessment = {
          ...assessment,
          status: AssessmentStatus.COMPLETED,
          completionPercentage: 100,
          questions: [
            { id: 'q1', question: 'Question 1?', answer: 'Answer 1', status: 'answered' },
            { id: 'q2', question: 'Question 2?', answer: 'Answer 2', status: 'answered' },
          ],
        };

        mockAssessmentRepository.findById.mockResolvedValue(assessment);
        mockAssessmentRepository.updateQuestions.mockResolvedValue(updatedAssessment);
        mockAssessmentRepository.updateStatus.mockResolvedValue(updatedAssessment);

        const answers = [
          { questionId: 'q1', answer: 'Answer 1' },
          { questionId: 'q2', answer: 'Answer 2' },
        ];

        const result = await assessmentService.bulkAnswerQuestions('1', answers);

        expect(mockAssessmentRepository.findById).toHaveBeenCalledWith('1');
        expect(mockAssessmentRepository.updateQuestions).toHaveBeenCalledWith('1', expect.any(Array));
        expect(mockAssessmentRepository.updateStatus).toHaveBeenCalledWith('1', AssessmentStatus.COMPLETED);
        expect(result).toEqual(updatedAssessment);
      });
    });
  });

  describe('Framework Support', () => {
    describe('getDefaultQuestions', () => {
      it('should return EU AI Act questions', async () => {
        const assessmentData = {
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
        };

        const expectedAssessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.NOT_STARTED,
          completionPercentage: 0,
          questions: [
            {
              id: 'eu-ai-1',
              question: 'What is the intended purpose and scope of your AI system?',
              status: 'unanswered',
              category: 'System Definition'
            }
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.create.mockResolvedValue(expectedAssessment);

        const result = await assessmentService.createAssessment(assessmentData);

        expect(result.questions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: 'eu-ai-1',
              question: 'What is the intended purpose and scope of your AI system?',
              category: 'System Definition'
            })
          ])
        );
      });

      it('should return ISO 42001 questions', async () => {
        const assessmentData = {
          projectId: 'project1',
          framework: ComplianceFramework.ISO_42001,
        };

        const expectedAssessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.ISO_42001,
          status: AssessmentStatus.NOT_STARTED,
          completionPercentage: 0,
          questions: [
            {
              id: 'iso-42001-1',
              question: 'How is AI governance integrated into your organizational structure?',
              status: 'unanswered',
              category: 'Governance'
            }
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.create.mockResolvedValue(expectedAssessment);

        const result = await assessmentService.createAssessment(assessmentData);

        expect(result.questions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: 'iso-42001-1',
              question: 'How is AI governance integrated into your organizational structure?',
              category: 'Governance'
            })
          ])
        );
      });
    });
  });

  describe('Assessment Progress', () => {
    describe('getAssessmentProgress', () => {
      it('should calculate progress correctly', async () => {
        const assessment: Assessment = {
          id: '1',
          projectId: 'project1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.IN_PROGRESS,
          completionPercentage: 60,
          questions: [
            { id: 'q1', question: 'Question 1?', status: 'answered' },
            { id: 'q2', question: 'Question 2?', status: 'reviewed' },
            { id: 'q3', question: 'Question 3?', status: 'answered' },
            { id: 'q4', question: 'Question 4?', status: 'unanswered' },
            { id: 'q5', question: 'Question 5?', status: 'unanswered' },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockAssessmentRepository.findById.mockResolvedValue(assessment);

        const result = await assessmentService.getAssessmentProgress('1');

        expect(result).toEqual({
          assessmentId: '1',
          framework: ComplianceFramework.EU_AI_ACT,
          status: AssessmentStatus.IN_PROGRESS,
          completionPercentage: 60,
          totalQuestions: 5,
          answeredQuestions: 3, // answered + reviewed
          reviewedQuestions: 1,
        });
      });

      it('should return null when assessment not found', async () => {
        mockAssessmentRepository.findById.mockResolvedValue(null);

        const result = await assessmentService.getAssessmentProgress('nonexistent');

        expect(result).toBeNull();
      });
    });
  });
});