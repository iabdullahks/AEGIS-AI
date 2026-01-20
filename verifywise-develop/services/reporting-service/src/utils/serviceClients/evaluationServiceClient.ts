import { evaluationServiceClient } from '../serviceClient';
import logger from '../logger';

export interface Evaluation {
  id: string;
  modelId: string;
  testSuiteId: string;
  status: string;
  startedAt: string;
  completedAt?: string;
  results?: EvaluationResults;
}

export interface EvaluationResults {
  overallScore: number;
  metrics: Record<string, number>;
  biasMetrics: BiasMetrics;
  fairnessMetrics: FairnessMetrics;
  testCases: TestCaseResult[];
}

export interface BiasMetrics {
  demographicParity: number;
  equalizedOdds: number;
  calibration: number;
}

export interface FairnessMetrics {
  statisticalParity: number;
  equalOpportunity: number;
  predictiveEquality: number;
}

export interface TestCaseResult {
  id: string;
  name: string;
  status: string;
  score: number;
  details: any;
}

export interface TestSuite {
  id: string;
  name: string;
  description: string;
  testCases: TestCase[];
  framework: string;
}

export interface TestCase {
  id: string;
  name: string;
  description: string;
  type: string;
  parameters: Record<string, any>;
}

export interface EvaluationMetrics {
  totalEvaluations: number;
  completedEvaluations: number;
  failedEvaluations: number;
  averageScore: number;
  evaluationsByStatus: Record<string, number>;
  evaluationsByModel: Record<string, number>;
}

export class EvaluationServiceClient {
  async getEvaluation(evaluationId: string): Promise<Evaluation | null> {
    try {
      return await evaluationServiceClient.get<Evaluation>(`/api/evaluations/${evaluationId}`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get evaluation ${evaluationId}:`, error);
      throw new Error(`Failed to retrieve evaluation: ${error.message}`);
    }
  }

  async getEvaluations(page: number = 1, limit: number = 50, filters?: {
    modelId?: string;
    status?: string;
    testSuiteId?: string;
  }): Promise<{
    data: Evaluation[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await evaluationServiceClient.get<any>('/api/evaluations', {
        params: { page, limit, ...filters },
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get evaluations:', error);
      throw new Error(`Failed to retrieve evaluations: ${error.message}`);
    }
  }

  async getModelEvaluations(modelId: string): Promise<Evaluation[]> {
    try {
      return await evaluationServiceClient.get<Evaluation[]>('/api/evaluations', {
        params: { modelId },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get evaluations for model ${modelId}:`, error);
      throw new Error(`Failed to retrieve model evaluations: ${error.message}`);
    }
  }

  async getLatestModelEvaluation(modelId: string): Promise<Evaluation | null> {
    try {
      const evaluations = await this.getModelEvaluations(modelId);
      return evaluations.length > 0 ? evaluations[0] : null;
    } catch (error: any) {
      logger.error(`Failed to get latest evaluation for model ${modelId}:`, error);
      return null;
    }
  }

  async getEvaluationResults(evaluationId: string): Promise<EvaluationResults | null> {
    try {
      return await evaluationServiceClient.get<EvaluationResults>(`/api/evaluations/${evaluationId}/results`, {
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get results for evaluation ${evaluationId}:`, error);
      throw new Error(`Failed to retrieve evaluation results: ${error.message}`);
    }
  }

  async getTestSuite(testSuiteId: string): Promise<TestSuite | null> {
    try {
      return await evaluationServiceClient.get<TestSuite>(`/api/test-suites/${testSuiteId}`, {
        cacheTtl: 900 // Cache for 15 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get test suite ${testSuiteId}:`, error);
      throw new Error(`Failed to retrieve test suite: ${error.message}`);
    }
  }

  async getTestSuites(): Promise<TestSuite[]> {
    try {
      return await evaluationServiceClient.get<TestSuite[]>('/api/test-suites', {
        cacheTtl: 900 // Cache for 15 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get test suites:', error);
      throw new Error(`Failed to retrieve test suites: ${error.message}`);
    }
  }

  async getEvaluationMetrics(): Promise<EvaluationMetrics> {
    try {
      return await evaluationServiceClient.get<EvaluationMetrics>('/api/evaluations/metrics', {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get evaluation metrics:', error);
      throw new Error(`Failed to retrieve evaluation metrics: ${error.message}`);
    }
  }

  async getRecentEvaluations(limit: number = 10): Promise<Evaluation[]> {
    try {
      return await evaluationServiceClient.get<Evaluation[]>('/api/evaluations/recent', {
        params: { limit },
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get recent evaluations:', error);
      throw new Error(`Failed to retrieve recent evaluations: ${error.message}`);
    }
  }

  async getFailedEvaluations(limit: number = 10): Promise<Evaluation[]> {
    try {
      return await evaluationServiceClient.get<Evaluation[]>('/api/evaluations/failed', {
        params: { limit },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get failed evaluations:', error);
      throw new Error(`Failed to retrieve failed evaluations: ${error.message}`);
    }
  }

  // Graceful fallback methods
  async getEvaluationSafely(evaluationId: string): Promise<Evaluation | null> {
    try {
      return await this.getEvaluation(evaluationId);
    } catch (error) {
      logger.warn(`Failed to get evaluation ${evaluationId}, returning null:`, error);
      return null;
    }
  }

  async getModelEvaluationsSafely(modelId: string): Promise<Evaluation[]> {
    try {
      return await this.getModelEvaluations(modelId);
    } catch (error) {
      logger.warn(`Failed to get model evaluations for ${modelId}, returning empty array:`, error);
      return [];
    }
  }

  async getEvaluationMetricsSafely(): Promise<EvaluationMetrics> {
    try {
      return await this.getEvaluationMetrics();
    } catch (error) {
      logger.warn('Failed to get evaluation metrics, returning defaults:', error);
      return {
        totalEvaluations: 0,
        completedEvaluations: 0,
        failedEvaluations: 0,
        averageScore: 0,
        evaluationsByStatus: {},
        evaluationsByModel: {}
      };
    }
  }

  async getTestSuitesSafely(): Promise<TestSuite[]> {
    try {
      return await this.getTestSuites();
    } catch (error) {
      logger.warn('Failed to get test suites, returning empty array:', error);
      return [];
    }
  }
}

export const evaluationService = new EvaluationServiceClient();