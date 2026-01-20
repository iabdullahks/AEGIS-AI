import { ServiceAggregator } from '../utils/serviceAggregator';
import * as serviceClients from '../utils/serviceClients';

// Mock all service clients
jest.mock('../utils/serviceClients', () => ({
  authService: {
    getUserSafely: jest.fn(),
    getUsersSafely: jest.fn(),
  },
  projectService: {
    getProjectMetricsSafely: jest.fn(),
    getProjectSafely: jest.fn(),
    getProjectsSafely: jest.fn(),
    getProjectAssessments: jest.fn(),
    getProjectTasks: jest.fn(),
    getUserProjects: jest.fn(),
  },
  riskService: {
    getRiskMetricsSafely: jest.fn(),
    getProjectRisksSafely: jest.fn(),
  },
  modelService: {
    getModelSummaryMetricsSafely: jest.fn(),
    getProjectModelsSafely: jest.fn(),
    getUserModels: jest.fn(),
  },
  policyService: {
    getPolicyMetricsSafely: jest.fn(),
    getProjectPolicies: jest.fn(),
  },
  evaluationService: {
    getEvaluationMetricsSafely: jest.fn(),
  },
  serviceHealthMonitor: {
    getAllServiceHealth: jest.fn(),
    getCircuitBreakerStates: jest.fn(),
    getCacheStatistics: jest.fn(),
  },
}));

describe('ServiceAggregator', () => {
  let serviceAggregator: ServiceAggregator;
  let mockProjectService: jest.Mocked<typeof serviceClients.projectService>;
  let mockRiskService: jest.Mocked<typeof serviceClients.riskService>;
  let mockModelService: jest.Mocked<typeof serviceClients.modelService>;
  let mockPolicyService: jest.Mocked<typeof serviceClients.policyService>;
  let mockEvaluationService: jest.Mocked<typeof serviceClients.evaluationService>;
  let mockServiceHealthMonitor: jest.Mocked<typeof serviceClients.serviceHealthMonitor>;

  beforeEach(() => {
    serviceAggregator = new ServiceAggregator();
    
    mockProjectService = serviceClients.projectService as jest.Mocked<typeof serviceClients.projectService>;
    mockRiskService = serviceClients.riskService as jest.Mocked<typeof serviceClients.riskService>;
    mockModelService = serviceClients.modelService as jest.Mocked<typeof serviceClients.modelService>;
    mockPolicyService = serviceClients.policyService as jest.Mocked<typeof serviceClients.policyService>;
    mockEvaluationService = serviceClients.evaluationService as jest.Mocked<typeof serviceClients.evaluationService>;
    mockServiceHealthMonitor = serviceClients.serviceHealthMonitor as jest.Mocked<typeof serviceClients.serviceHealthMonitor>;

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('getDashboardData', () => {
    it('should aggregate data successfully when all services are healthy', async () => {
      // Mock successful responses from all services
      mockProjectService.getProjectMetricsSafely.mockResolvedValue({
        totalProjects: 10,
        activeProjects: 7,
        completedProjects: 3,
        projectsByStatus: { active: 7, completed: 3 },
        projectsByFramework: { 'EU AI Act': 5, 'ISO 42001': 5 }
      });

      mockRiskService.getRiskMetricsSafely.mockResolvedValue({
        totalRisks: 15,
        highRisks: 3,
        mediumRisks: 7,
        lowRisks: 5,
        risksByCategory: { technical: 8, compliance: 7 },
        risksByStatus: { open: 10, mitigated: 5 },
        averageRiskScore: 6.5
      });

      mockModelService.getModelSummaryMetricsSafely.mockResolvedValue({
        totalModels: 8,
        activeModels: 6,
        deployedModels: 4,
        modelsByType: { 'LLM': 5, 'ML': 3 },
        modelsByFramework: { 'TensorFlow': 4, 'PyTorch': 4 },
        modelsByStatus: { active: 6, inactive: 2 }
      });

      mockPolicyService.getPolicyMetricsSafely.mockResolvedValue({
        totalPolicies: 12,
        activePolicies: 10,
        draftPolicies: 2,
        expiredPolicies: 0,
        policiesByCategory: { security: 6, compliance: 6 },
        policiesByStatus: { active: 10, draft: 2 },
        policiesByFramework: { 'EU AI Act': 8, 'ISO 42001': 4 }
      });

      mockEvaluationService.getEvaluationMetricsSafely.mockResolvedValue({
        totalEvaluations: 25,
        completedEvaluations: 20,
        failedEvaluations: 5,
        averageScore: 85.5,
        evaluationsByStatus: { completed: 20, failed: 5 },
        evaluationsByModel: { 'model-1': 10, 'model-2': 15 }
      });

      mockServiceHealthMonitor.getAllServiceHealth.mockReturnValue({
        auth: true,
        project: true,
        risk: true,
        model: true,
        policy: true,
        evaluation: true,
        notification: true
      });

      mockServiceHealthMonitor.getCircuitBreakerStates.mockReturnValue({
        auth: null,
        project: null,
        risk: null,
        model: null,
        policy: null,
        evaluation: null,
        notification: null
      });

      mockServiceHealthMonitor.getCacheStatistics.mockReturnValue({
        auth: { size: 10, maxSize: 100 },
        project: { size: 15, maxSize: 100 },
        risk: { size: 8, maxSize: 100 },
        model: { size: 12, maxSize: 100 },
        policy: { size: 20, maxSize: 100 },
        evaluation: { size: 5, maxSize: 100 },
        notification: null
      });

      const result = await serviceAggregator.getDashboardData();

      expect(result).toBeDefined();
      expect(result.executiveView.totalProjects).toBe(10);
      expect(result.executiveView.activeRisks).toBe(10); // high + medium risks
      expect(result.executiveView.complianceScore).toBeGreaterThan(0);
      expect(result.operationalView.projectMetrics).toBeDefined();
      expect(result.serviceHealth.overallHealth).toBe('healthy');
      expect(result.lastUpdated).toBeDefined();
    });

    it('should handle partial service failures gracefully', async () => {
      // Mock some services failing
      mockProjectService.getProjectMetricsSafely.mockResolvedValue({
        totalProjects: 5,
        activeProjects: 3,
        completedProjects: 2,
        projectsByStatus: { active: 3, completed: 2 },
        projectsByFramework: { 'EU AI Act': 3, 'ISO 42001': 2 }
      });

      mockRiskService.getRiskMetricsSafely.mockResolvedValue({
        totalRisks: 0,
        highRisks: 0,
        mediumRisks: 0,
        lowRisks: 0,
        risksByCategory: {},
        risksByStatus: {},
        averageRiskScore: 0
      });

      // Model service fails
      mockModelService.getModelSummaryMetricsSafely.mockResolvedValue({
        totalModels: 0,
        activeModels: 0,
        deployedModels: 0,
        modelsByType: {},
        modelsByFramework: {},
        modelsByStatus: {}
      });

      mockPolicyService.getPolicyMetricsSafely.mockResolvedValue({
        totalPolicies: 0,
        activePolicies: 0,
        draftPolicies: 0,
        expiredPolicies: 0,
        policiesByCategory: {},
        policiesByStatus: {},
        policiesByFramework: {}
      });

      mockEvaluationService.getEvaluationMetricsSafely.mockResolvedValue({
        totalEvaluations: 0,
        completedEvaluations: 0,
        failedEvaluations: 0,
        averageScore: 0,
        evaluationsByStatus: {},
        evaluationsByModel: {}
      });

      mockServiceHealthMonitor.getAllServiceHealth.mockReturnValue({
        auth: true,
        project: true,
        risk: false, // Risk service is down
        model: false, // Model service is down
        policy: true,
        evaluation: true,
        notification: true
      });

      const result = await serviceAggregator.getDashboardData();

      expect(result).toBeDefined();
      expect(result.executiveView.totalProjects).toBe(5);
      expect(result.serviceHealth.overallHealth).toBe('degraded'); // Some services are down
      expect(result.lastUpdated).toBeDefined();
    });

    it('should return fallback data when all services fail', async () => {
      // Mock all services returning default/empty values
      mockProjectService.getProjectMetricsSafely.mockResolvedValue({
        totalProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        projectsByStatus: {},
        projectsByFramework: {}
      });

      mockRiskService.getRiskMetricsSafely.mockResolvedValue({
        totalRisks: 0,
        highRisks: 0,
        mediumRisks: 0,
        lowRisks: 0,
        risksByCategory: {},
        risksByStatus: {},
        averageRiskScore: 0
      });

      mockModelService.getModelSummaryMetricsSafely.mockResolvedValue({
        totalModels: 0,
        activeModels: 0,
        deployedModels: 0,
        modelsByType: {},
        modelsByFramework: {},
        modelsByStatus: {}
      });

      mockPolicyService.getPolicyMetricsSafely.mockResolvedValue({
        totalPolicies: 0,
        activePolicies: 0,
        draftPolicies: 0,
        expiredPolicies: 0,
        policiesByCategory: {},
        policiesByStatus: {},
        policiesByFramework: {}
      });

      mockEvaluationService.getEvaluationMetricsSafely.mockResolvedValue({
        totalEvaluations: 0,
        completedEvaluations: 0,
        failedEvaluations: 0,
        averageScore: 0,
        evaluationsByStatus: {},
        evaluationsByModel: {}
      });

      mockServiceHealthMonitor.getAllServiceHealth.mockReturnValue({
        auth: false,
        project: false,
        risk: false,
        model: false,
        policy: false,
        evaluation: false,
        notification: false
      });

      const result = await serviceAggregator.getDashboardData();

      expect(result).toBeDefined();
      expect(result.executiveView.totalProjects).toBe(0);
      expect(result.executiveView.activeRisks).toBe(0);
      expect(result.executiveView.complianceScore).toBe(100); // Default when no risks
      expect(result.serviceHealth.overallHealth).toBe('unhealthy');
    });
  });

  describe('getProjectDetails', () => {
    const projectId = 'test-project-123';

    it('should aggregate project details successfully', async () => {
      const mockProject = {
        id: projectId,
        name: 'Test Project',
        description: 'A test project',
        status: 'active',
        ownerId: 'user-123',
        teamMembers: ['user-123'],
        startDate: new Date().toISOString(),
        complianceFrameworks: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const mockRisks = [
        {
          id: 'risk-1',
          title: 'Test Risk 1',
          description: 'Test risk description',
          category: 'technical',
          severity: 'high',
          likelihood: 'medium',
          riskScore: 8,
          status: 'identified',
          ownerId: 'user-123',
          relatedEntityType: 'project' as const,
          relatedEntityId: projectId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'risk-2',
          title: 'Test Risk 2',
          description: 'Test risk description 2',
          category: 'operational',
          severity: 'medium',
          likelihood: 'low',
          riskScore: 4,
          status: 'assessed',
          ownerId: 'user-123',
          relatedEntityType: 'project' as const,
          relatedEntityId: projectId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      const mockModels = [
        {
          id: 'model-1',
          name: 'Test Model 1',
          description: 'Test model description',
          type: 'nlp',
          framework: 'pytorch',
          version: '1.0.0',
          status: 'trained',
          ownerId: 'user-123',
          projectId: projectId,
          trainingData: 'training-data-path',
          parameters: {},
          tags: ['test'],
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      mockProjectService.getProjectSafely.mockResolvedValue(mockProject);
      mockRiskService.getProjectRisksSafely.mockResolvedValue(mockRisks);
      mockModelService.getProjectModelsSafely.mockResolvedValue(mockModels);
      mockPolicyService.getProjectPolicies.mockResolvedValue([]);
      mockProjectService.getProjectAssessments.mockResolvedValue([]);
      mockProjectService.getProjectTasks.mockResolvedValue([]);

      const result = await serviceAggregator.getProjectDetails(projectId);

      expect(result).toBeDefined();
      expect(result!.project).toEqual(mockProject);
      expect(result!.risks).toEqual(mockRisks);
      expect(result!.models).toEqual(mockModels);
      expect(result!.policies).toEqual([]);
      expect(result!.assessments).toEqual([]);
      expect(result!.tasks).toEqual([]);
    });

    it('should return null when project does not exist', async () => {
      mockProjectService.getProjectSafely.mockResolvedValue(null);

      const result = await serviceAggregator.getProjectDetails(projectId);

      expect(result).toBeNull();
    });

    it('should handle partial failures in related data', async () => {
      const mockProject = {
        id: projectId,
        name: 'Test Project',
        description: 'A test project',
        status: 'active',
        ownerId: 'user-123',
        teamMembers: ['user-123'],
        startDate: new Date().toISOString(),
        complianceFrameworks: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      mockProjectService.getProjectSafely.mockResolvedValue(mockProject);
      mockRiskService.getProjectRisksSafely.mockResolvedValue([]); // Empty due to service failure
      mockModelService.getProjectModelsSafely.mockResolvedValue([]); // Empty due to service failure
      mockPolicyService.getProjectPolicies.mockRejectedValue(new Error('Policy service unavailable'));
      mockProjectService.getProjectAssessments.mockRejectedValue(new Error('Assessment service unavailable'));
      mockProjectService.getProjectTasks.mockRejectedValue(new Error('Task service unavailable'));

      const result = await serviceAggregator.getProjectDetails(projectId);

      expect(result).toBeDefined();
      expect(result!.project).toEqual(mockProject);
      expect(result!.risks).toEqual([]);
      expect(result!.models).toEqual([]);
      expect(result!.policies).toEqual([]);
      expect(result!.assessments).toEqual([]);
      expect(result!.tasks).toEqual([]);
    });
  });

  describe('getUserActivitySummary', () => {
    const userId = 'user-123';

    it('should aggregate user activity successfully', async () => {
      const mockProjects = [
        {
          id: 'project-1',
          name: 'User Project 1',
          description: 'User project description',
          status: 'active',
          ownerId: userId,
          teamMembers: [userId],
          startDate: new Date().toISOString(),
          complianceFrameworks: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'project-2',
          name: 'User Project 2',
          description: 'User project description 2',
          status: 'active',
          ownerId: userId,
          teamMembers: [userId],
          startDate: new Date().toISOString(),
          complianceFrameworks: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      const mockModels = [
        {
          id: 'model-1',
          name: 'User Model 1',
          description: 'User model description',
          type: 'nlp',
          framework: 'pytorch',
          version: '1.0.0',
          status: 'trained',
          ownerId: userId,
          trainingData: 'training-data-path',
          parameters: {},
          tags: ['user'],
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      mockProjectService.getUserProjects.mockResolvedValue(mockProjects);
      mockModelService.getUserModels.mockResolvedValue(mockModels);

      const result = await serviceAggregator.getUserActivitySummary(userId);

      expect(result).toBeDefined();
      expect(result.projects).toEqual(mockProjects);
      expect(result.models).toEqual(mockModels);
      expect(result.recentActivity).toEqual([]); // TODO: Implement activity logs
    });

    it('should handle service failures gracefully', async () => {
      mockProjectService.getUserProjects.mockRejectedValue(new Error('Project service unavailable'));
      mockModelService.getUserModels.mockRejectedValue(new Error('Model service unavailable'));

      const result = await serviceAggregator.getUserActivitySummary(userId);

      expect(result).toBeDefined();
      expect(result.projects).toEqual([]);
      expect(result.models).toEqual([]);
      expect(result.recentActivity).toEqual([]);
    });
  });

  describe('Compliance score calculation', () => {
    it('should calculate compliance score correctly with various risk levels', async () => {
      const testCases = [
        {
          risks: { totalRisks: 0, highRisks: 0, mediumRisks: 0, lowRisks: 0 },
          policies: { totalPolicies: 10, activePolicies: 10 },
          expectedScore: 100
        },
        {
          risks: { totalRisks: 10, highRisks: 5, mediumRisks: 3, lowRisks: 2 },
          policies: { totalPolicies: 10, activePolicies: 10 },
          expectedScore: 85 // 100 - (5/10 * 30) = 85
        },
        {
          risks: { totalRisks: 10, highRisks: 0, mediumRisks: 0, lowRisks: 10 },
          policies: { totalPolicies: 10, activePolicies: 5 },
          expectedScore: 90 // 100 - (5/10 * 20) = 90
        },
        {
          risks: { totalRisks: 10, highRisks: 10, mediumRisks: 0, lowRisks: 0 },
          policies: { totalPolicies: 10, activePolicies: 0 },
          expectedScore: 50 // 100 - (10/10 * 30) - (10/10 * 20) = 50
        }
      ];

      for (const testCase of testCases) {
        mockProjectService.getProjectMetricsSafely.mockResolvedValue({
          totalProjects: 5,
          activeProjects: 3,
          completedProjects: 2,
          projectsByStatus: {},
          projectsByFramework: {}
        });

        mockRiskService.getRiskMetricsSafely.mockResolvedValue({
          ...testCase.risks,
          risksByCategory: {},
          risksByStatus: {},
          averageRiskScore: 0
        });

        mockModelService.getModelSummaryMetricsSafely.mockResolvedValue({
          totalModels: 0,
          activeModels: 0,
          deployedModels: 0,
          modelsByType: {},
          modelsByFramework: {},
          modelsByStatus: {}
        });

        mockPolicyService.getPolicyMetricsSafely.mockResolvedValue({
          ...testCase.policies,
          draftPolicies: 0,
          expiredPolicies: 0,
          policiesByCategory: {},
          policiesByStatus: {},
          policiesByFramework: {}
        });

        mockEvaluationService.getEvaluationMetricsSafely.mockResolvedValue({
          totalEvaluations: 0,
          completedEvaluations: 0,
          failedEvaluations: 0,
          averageScore: 0,
          evaluationsByStatus: {},
          evaluationsByModel: {}
        });

        mockServiceHealthMonitor.getAllServiceHealth.mockReturnValue({
          auth: true,
          project: true,
          risk: true,
          model: true,
          policy: true,
          evaluation: true,
          notification: true
        });

        const result = await serviceAggregator.getDashboardData();
        expect(result.executiveView.complianceScore).toBe(testCase.expectedScore);
      }
    });
  });
});