import { policyServiceClient } from '../serviceClient';
import logger from '../logger';

export interface Policy {
  id: string;
  title: string;
  description: string;
  content: string;
  version: string;
  status: string;
  category: string;
  ownerId: string;
  approvedBy?: string;
  approvedAt?: string;
  effectiveDate?: string;
  expiryDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PolicyTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  framework: string;
  content: string;
  variables: string[];
}

export interface ComplianceFramework {
  id: string;
  name: string;
  description: string;
  version: string;
  requirements: any[];
  controls: any[];
}

export interface PolicyMetrics {
  totalPolicies: number;
  activePolicies: number;
  draftPolicies: number;
  expiredPolicies: number;
  policiesByCategory: Record<string, number>;
  policiesByStatus: Record<string, number>;
  policiesByFramework: Record<string, number>;
}

export class PolicyServiceClient {
  async getPolicy(policyId: string): Promise<Policy | null> {
    try {
      return await policyServiceClient.get<Policy>(`/api/policies/${policyId}`, {
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get policy ${policyId}:`, error);
      throw new Error(`Failed to retrieve policy: ${error.message}`);
    }
  }

  async getPolicies(page: number = 1, limit: number = 50, filters?: {
    status?: string;
    category?: string;
    framework?: string;
    ownerId?: string;
  }): Promise<{
    data: Policy[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await policyServiceClient.get<any>('/api/policies', {
        params: { page, limit, ...filters },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get policies:', error);
      throw new Error(`Failed to retrieve policies: ${error.message}`);
    }
  }

  async getPoliciesByIds(policyIds: string[]): Promise<Policy[]> {
    try {
      if (policyIds.length === 0) return [];
      
      return await policyServiceClient.post<Policy[]>('/api/policies/batch', {
        policyIds
      });
    } catch (error: any) {
      logger.error('Failed to get policies by IDs:', error);
      throw new Error(`Failed to retrieve policies: ${error.message}`);
    }
  }

  async getActivePolicies(): Promise<Policy[]> {
    try {
      return await policyServiceClient.get<Policy[]>('/api/policies/active', {
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get active policies:', error);
      throw new Error(`Failed to retrieve active policies: ${error.message}`);
    }
  }

  async getPolicyTemplates(framework?: string): Promise<PolicyTemplate[]> {
    try {
      return await policyServiceClient.get<PolicyTemplate[]>('/api/policy-templates', {
        params: framework ? { framework } : {},
        cacheTtl: 900 // Cache for 15 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get policy templates:', error);
      throw new Error(`Failed to retrieve policy templates: ${error.message}`);
    }
  }

  async getComplianceFrameworks(): Promise<ComplianceFramework[]> {
    try {
      return await policyServiceClient.get<ComplianceFramework[]>('/api/compliance-frameworks', {
        cacheTtl: 1800 // Cache for 30 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get compliance frameworks:', error);
      throw new Error(`Failed to retrieve compliance frameworks: ${error.message}`);
    }
  }

  async getComplianceFramework(frameworkId: string): Promise<ComplianceFramework | null> {
    try {
      return await policyServiceClient.get<ComplianceFramework>(`/api/compliance-frameworks/${frameworkId}`, {
        cacheTtl: 1800 // Cache for 30 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get compliance framework ${frameworkId}:`, error);
      throw new Error(`Failed to retrieve compliance framework: ${error.message}`);
    }
  }

  async getPolicyMetrics(): Promise<PolicyMetrics> {
    try {
      return await policyServiceClient.get<PolicyMetrics>('/api/policies/metrics', {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get policy metrics:', error);
      throw new Error(`Failed to retrieve policy metrics: ${error.message}`);
    }
  }

  async getProjectPolicies(projectId: string): Promise<Policy[]> {
    try {
      return await policyServiceClient.get<Policy[]>(`/api/projects/${projectId}/policies`, {
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get policies for project ${projectId}:`, error);
      throw new Error(`Failed to retrieve project policies: ${error.message}`);
    }
  }

  async getExpiringPolicies(days: number = 30): Promise<Policy[]> {
    try {
      return await policyServiceClient.get<Policy[]>('/api/policies/expiring', {
        params: { days },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get expiring policies:', error);
      throw new Error(`Failed to retrieve expiring policies: ${error.message}`);
    }
  }

  // Graceful fallback methods
  async getPolicySafely(policyId: string): Promise<Policy | null> {
    try {
      return await this.getPolicy(policyId);
    } catch (error) {
      logger.warn(`Failed to get policy ${policyId}, returning null:`, error);
      return null;
    }
  }

  async getPoliciesSafely(policyIds: string[]): Promise<Policy[]> {
    try {
      return await this.getPoliciesByIds(policyIds);
    } catch (error) {
      logger.warn('Failed to get policies, returning empty array:', error);
      return [];
    }
  }

  async getActivePoliciesSafely(): Promise<Policy[]> {
    try {
      return await this.getActivePolicies();
    } catch (error) {
      logger.warn('Failed to get active policies, returning empty array:', error);
      return [];
    }
  }

  async getPolicyMetricsSafely(): Promise<PolicyMetrics> {
    try {
      return await this.getPolicyMetrics();
    } catch (error) {
      logger.warn('Failed to get policy metrics, returning defaults:', error);
      return {
        totalPolicies: 0,
        activePolicies: 0,
        draftPolicies: 0,
        expiredPolicies: 0,
        policiesByCategory: {},
        policiesByStatus: {},
        policiesByFramework: {}
      };
    }
  }

  async getComplianceFrameworksSafely(): Promise<ComplianceFramework[]> {
    try {
      return await this.getComplianceFrameworks();
    } catch (error) {
      logger.warn('Failed to get compliance frameworks, returning empty array:', error);
      return [];
    }
  }
}

export const policyService = new PolicyServiceClient();