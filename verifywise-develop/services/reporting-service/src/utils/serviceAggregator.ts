import logger from './logger';
import {
  projectService,
  riskService,
  modelService,
  policyService,
  evaluationService,
  serviceHealthMonitor,
  CircuitBreakerState
} from './serviceClients';

export interface DashboardData {
  executiveView: ExecutiveMetrics;
  operationalView: OperationalMetrics;
  serviceHealth: ServiceHealthStatus;
  lastUpdated: string;
}

export interface ExecutiveMetrics {
  totalProjects: number;
  activeRisks: number;
  complianceScore: number;
  recentIncidents: number;
  trendData: TrendData[];
  modelPerformance: ModelPerformanceData;
  policyCompliance: PolicyComplianceData;
}

export interface OperationalMetrics {
  projectMetrics: any;
  riskMetrics: any;
  modelMetrics: any;
  policyMetrics: any;
  evaluationMetrics: any;
  recentActivity: ActivityItem[];
}

export interface ServiceHealthStatus {
  services: Record<string, boolean>;
  circuitBreakers: Record<string, CircuitBreakerState | null>;
  cacheStats: Record<string, { size: number; maxSize: number } | null>;
  overallHealth: 'healthy' | 'degraded' | 'unhealthy';
}

export interface TrendData {
  date: string;
  value: number;
  metric: string;
}

export interface ModelPerformanceData {
  averageAccuracy: number;
  totalModels: number;
  deployedModels: number;
  recentEvaluations: number;
}

export interface PolicyComplianceData {
  totalPolicies: number;
  activePolicies: number;
  complianceRate: number;
  expiringPolicies: number;
}

export interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  userId?: string;
  entityType?: string;
  entityId?: string;
}

export class ServiceAggregator {
  private fallbackData: Partial<DashboardData> = {};

  async getDashboardData(): Promise<DashboardData> {
    const startTime = Date.now();
    logger.info('Starting dashboard data aggregation');

    try {
      // Get service health status first
      const serviceHealth = this.getServiceHealthStatus();

      // Aggregate data from all services with graceful degradation
      const [
        executiveView,
        operationalView
      ] = await Promise.allSettled([
        this.getExecutiveMetrics(),
        this.getOperationalMetrics()
      ]);

      const dashboardData: DashboardData = {
        executiveView: executiveView.status === 'fulfilled' 
          ? executiveView.value 
          : this.getFallbackExecutiveMetrics(),
        operationalView: operationalView.status === 'fulfilled' 
          ? operationalView.value 
          : this.getFallbackOperationalMetrics(),
        serviceHealth,
        lastUpdated: new Date().toISOString()
      };

      const duration = Date.now() - startTime;
      logger.info(`Dashboard data aggregation completed in ${duration}ms`);

      // Cache successful results for fallback
      this.fallbackData = dashboardData;

      return dashboardData;
    } catch (error) {
      logger.error('Failed to aggregate dashboard data:', error);
      
      // Return cached fallback data if available
      if (this.fallbackData.executiveView && this.fallbackData.operationalView) {
        logger.warn('Returning cached fallback data');
        return {
          ...this.fallbackData,
          serviceHealth: this.getServiceHealthStatus(),
          lastUpdated: new Date().toISOString()
        } as DashboardData;
      }

      // Return minimal fallback data
      return this.getMinimalFallbackData();
    }
  }

  private async getExecutiveMetrics(): Promise<ExecutiveMetrics> {
    logger.debug('Aggregating executive metrics');

    // Use Promise.allSettled to handle individual service failures gracefully
    const [
      projectMetricsResult,
      riskMetricsResult,
      modelMetricsResult,
      policyMetricsResult,
      evaluationMetricsResult
    ] = await Promise.allSettled([
      projectService.getProjectMetricsSafely(),
      riskService.getRiskMetricsSafely(),
      modelService.getModelSummaryMetricsSafely(),
      policyService.getPolicyMetricsSafely(),
      evaluationService.getEvaluationMetricsSafely()
    ]);

    const projectMetrics = projectMetricsResult.status === 'fulfilled' 
      ? projectMetricsResult.value 
      : { totalProjects: 0, activeProjects: 0, completedProjects: 0, projectsByStatus: {}, projectsByFramework: {} };

    const riskMetrics = riskMetricsResult.status === 'fulfilled' 
      ? riskMetricsResult.value 
      : { totalRisks: 0, highRisks: 0, mediumRisks: 0, lowRisks: 0, risksByCategory: {}, risksByStatus: {}, averageRiskScore: 0 };

    const modelMetrics = modelMetricsResult.status === 'fulfilled' 
      ? modelMetricsResult.value 
      : { totalModels: 0, activeModels: 0, deployedModels: 0, modelsByType: {}, modelsByFramework: {}, modelsByStatus: {} };

    const policyMetrics = policyMetricsResult.status === 'fulfilled' 
      ? policyMetricsResult.value 
      : { totalPolicies: 0, activePolicies: 0, draftPolicies: 0, expiredPolicies: 0, policiesByCategory: {}, policiesByStatus: {}, policiesByFramework: {} };

    const evaluationMetrics = evaluationMetricsResult.status === 'fulfilled' 
      ? evaluationMetricsResult.value 
      : { totalEvaluations: 0, completedEvaluations: 0, failedEvaluations: 0, averageScore: 0, evaluationsByStatus: {}, evaluationsByModel: {} };

    // Calculate compliance score based on available data
    const complianceScore = this.calculateComplianceScore(
      projectMetrics,
      riskMetrics,
      policyMetrics
    );

    // Generate trend data (simplified for now)
    const trendData = this.generateTrendData(projectMetrics, riskMetrics);

    return {
      totalProjects: projectMetrics.totalProjects,
      activeRisks: riskMetrics.highRisks + riskMetrics.mediumRisks,
      complianceScore,
      recentIncidents: riskMetrics.highRisks,
      trendData,
      modelPerformance: {
        averageAccuracy: evaluationMetrics.averageScore,
        totalModels: modelMetrics.totalModels,
        deployedModels: modelMetrics.deployedModels,
        recentEvaluations: evaluationMetrics.completedEvaluations
      },
      policyCompliance: {
        totalPolicies: policyMetrics.totalPolicies,
        activePolicies: policyMetrics.activePolicies,
        complianceRate: policyMetrics.totalPolicies > 0 
          ? (policyMetrics.activePolicies / policyMetrics.totalPolicies) * 100 
          : 0,
        expiringPolicies: policyMetrics.expiredPolicies
      }
    };
  }

  private async getOperationalMetrics(): Promise<OperationalMetrics> {
    logger.debug('Aggregating operational metrics');

    const [
      projectMetricsResult,
      riskMetricsResult,
      modelMetricsResult,
      policyMetricsResult,
      evaluationMetricsResult
    ] = await Promise.allSettled([
      projectService.getProjectMetricsSafely(),
      riskService.getRiskMetricsSafely(),
      modelService.getModelSummaryMetricsSafely(),
      policyService.getPolicyMetricsSafely(),
      evaluationService.getEvaluationMetricsSafely()
    ]);

    return {
      projectMetrics: projectMetricsResult.status === 'fulfilled' ? projectMetricsResult.value : null,
      riskMetrics: riskMetricsResult.status === 'fulfilled' ? riskMetricsResult.value : null,
      modelMetrics: modelMetricsResult.status === 'fulfilled' ? modelMetricsResult.value : null,
      policyMetrics: policyMetricsResult.status === 'fulfilled' ? policyMetricsResult.value : null,
      evaluationMetrics: evaluationMetricsResult.status === 'fulfilled' ? evaluationMetricsResult.value : null,
      recentActivity: [] // TODO: Implement activity aggregation from event logs
    };
  }

  private getServiceHealthStatus(): ServiceHealthStatus {
    const services = serviceHealthMonitor.getAllServiceHealth();
    const circuitBreakers = serviceHealthMonitor.getCircuitBreakerStates();
    const cacheStats = serviceHealthMonitor.getCacheStatistics();

    // Determine overall health
    const healthyServices = Object.values(services).filter(Boolean).length;
    const totalServices = Object.keys(services).length;
    const healthRatio = healthyServices / totalServices;

    let overallHealth: 'healthy' | 'degraded' | 'unhealthy';
    if (healthRatio >= 0.8) {
      overallHealth = 'healthy';
    } else if (healthRatio >= 0.5) {
      overallHealth = 'degraded';
    } else {
      overallHealth = 'unhealthy';
    }

    return {
      services,
      circuitBreakers,
      cacheStats,
      overallHealth
    };
  }

  private calculateComplianceScore(
    _projectMetrics: any,
    riskMetrics: any,
    policyMetrics: any
  ): number {
    // Simplified compliance score calculation
    // In a real implementation, this would be more sophisticated
    let score = 100;

    // Deduct points for high risks
    if (riskMetrics.totalRisks > 0) {
      const highRiskRatio = riskMetrics.highRisks / riskMetrics.totalRisks;
      score -= highRiskRatio * 30;
    }

    // Deduct points for inactive policies
    if (policyMetrics.totalPolicies > 0) {
      const inactivePolicyRatio = (policyMetrics.totalPolicies - policyMetrics.activePolicies) / policyMetrics.totalPolicies;
      score -= inactivePolicyRatio * 20;
    }

    // Ensure score is between 0 and 100
    return Math.max(0, Math.min(100, Math.round(score)));
  }

  private generateTrendData(_projectMetrics: any, _riskMetrics: any): TrendData[] {
    // Simplified trend data generation
    // In a real implementation, this would use historical data
    const now = new Date();
    const trends: TrendData[] = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      
      trends.push({
        date: date.toISOString().split('T')[0],
        value: _projectMetrics.totalProjects + Math.floor(Math.random() * 5) - 2,
        metric: 'projects'
      });
    }

    return trends;
  }

  private getFallbackExecutiveMetrics(): ExecutiveMetrics {
    return {
      totalProjects: 0,
      activeRisks: 0,
      complianceScore: 0,
      recentIncidents: 0,
      trendData: [],
      modelPerformance: {
        averageAccuracy: 0,
        totalModels: 0,
        deployedModels: 0,
        recentEvaluations: 0
      },
      policyCompliance: {
        totalPolicies: 0,
        activePolicies: 0,
        complianceRate: 0,
        expiringPolicies: 0
      }
    };
  }

  private getFallbackOperationalMetrics(): OperationalMetrics {
    return {
      projectMetrics: null,
      riskMetrics: null,
      modelMetrics: null,
      policyMetrics: null,
      evaluationMetrics: null,
      recentActivity: []
    };
  }

  private getMinimalFallbackData(): DashboardData {
    return {
      executiveView: this.getFallbackExecutiveMetrics(),
      operationalView: this.getFallbackOperationalMetrics(),
      serviceHealth: this.getServiceHealthStatus(),
      lastUpdated: new Date().toISOString()
    };
  }

  // Method to get detailed project information with related data
  async getProjectDetails(projectId: string): Promise<{
    project: any;
    risks: any[];
    models: any[];
    policies: any[];
    assessments: any[];
    tasks: any[];
  } | null> {
    try {
      logger.info(`Aggregating project details for ${projectId}`);

      const [
        projectResult,
        risksResult,
        modelsResult,
        policiesResult,
        assessmentsResult,
        tasksResult
      ] = await Promise.allSettled([
        projectService.getProjectSafely(projectId),
        riskService.getProjectRisksSafely(projectId),
        modelService.getProjectModelsSafely(projectId),
        policyService.getProjectPolicies(projectId).catch(() => []),
        projectService.getProjectAssessments(projectId).catch(() => []),
        projectService.getProjectTasks(projectId).catch(() => [])
      ]);

      const project = projectResult.status === 'fulfilled' ? projectResult.value : null;
      if (!project) {
        return null;
      }

      return {
        project,
        risks: risksResult.status === 'fulfilled' ? risksResult.value : [],
        models: modelsResult.status === 'fulfilled' ? modelsResult.value : [],
        policies: policiesResult.status === 'fulfilled' ? policiesResult.value : [],
        assessments: assessmentsResult.status === 'fulfilled' ? assessmentsResult.value : [],
        tasks: tasksResult.status === 'fulfilled' ? tasksResult.value : []
      };
    } catch (error) {
      logger.error(`Failed to aggregate project details for ${projectId}:`, error);
      return null;
    }
  }

  // Method to get user activity summary
  async getUserActivitySummary(userId: string): Promise<{
    projects: any[];
    models: any[];
    recentActivity: ActivityItem[];
  }> {
    try {
      logger.info(`Aggregating user activity for ${userId}`);

      const [
        projectsResult,
        modelsResult
      ] = await Promise.allSettled([
        projectService.getUserProjects(userId).catch(() => []),
        modelService.getUserModels(userId).catch(() => [])
      ]);

      return {
        projects: projectsResult.status === 'fulfilled' ? projectsResult.value : [],
        models: modelsResult.status === 'fulfilled' ? modelsResult.value : [],
        recentActivity: [] // TODO: Implement from activity logs
      };
    } catch (error) {
      logger.error(`Failed to aggregate user activity for ${userId}:`, error);
      return {
        projects: [],
        models: [],
        recentActivity: []
      };
    }
  }
}

export const serviceAggregator = new ServiceAggregator();