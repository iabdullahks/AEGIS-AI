import { riskServiceClient } from '../serviceClient';
import logger from '../logger';

export interface Risk {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  likelihood: string;
  riskScore: number;
  status: string;
  ownerId: string;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  description: string;
  contactInfo: any;
  riskLevel: string;
  complianceStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface RiskMitigation {
  id: string;
  riskId: string;
  strategy: string;
  status: string;
  implementationDate?: string;
  effectiveness: number;
}

export interface RiskMetrics {
  totalRisks: number;
  highRisks: number;
  mediumRisks: number;
  lowRisks: number;
  risksByCategory: Record<string, number>;
  risksByStatus: Record<string, number>;
  averageRiskScore: number;
}

export class RiskServiceClient {
  async getRisk(riskId: string): Promise<Risk | null> {
    try {
      return await riskServiceClient.get<Risk>(`/api/risks/${riskId}`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get risk ${riskId}:`, error);
      throw new Error(`Failed to retrieve risk: ${error.message}`);
    }
  }

  async getRisks(page: number = 1, limit: number = 50, filters?: {
    severity?: string;
    status?: string;
    category?: string;
    relatedEntityType?: string;
    relatedEntityId?: string;
  }): Promise<{
    data: Risk[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await riskServiceClient.get<any>('/api/risks', {
        params: { page, limit, ...filters },
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get risks:', error);
      throw new Error(`Failed to retrieve risks: ${error.message}`);
    }
  }

  async getProjectRisks(projectId: string): Promise<Risk[]> {
    try {
      return await riskServiceClient.get<Risk[]>('/api/risks', {
        params: { relatedEntityType: 'project', relatedEntityId: projectId },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get risks for project ${projectId}:`, error);
      throw new Error(`Failed to retrieve project risks: ${error.message}`);
    }
  }

  async getModelRisks(modelId: string): Promise<Risk[]> {
    try {
      return await riskServiceClient.get<Risk[]>('/api/risks', {
        params: { relatedEntityType: 'model', relatedEntityId: modelId },
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get risks for model ${modelId}:`, error);
      throw new Error(`Failed to retrieve model risks: ${error.message}`);
    }
  }

  async getVendor(vendorId: string): Promise<Vendor | null> {
    try {
      return await riskServiceClient.get<Vendor>(`/api/vendors/${vendorId}`, {
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get vendor ${vendorId}:`, error);
      throw new Error(`Failed to retrieve vendor: ${error.message}`);
    }
  }

  async getVendors(page: number = 1, limit: number = 50): Promise<{
    data: Vendor[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await riskServiceClient.get<any>('/api/vendors', {
        params: { page, limit },
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get vendors:', error);
      throw new Error(`Failed to retrieve vendors: ${error.message}`);
    }
  }

  async getRiskMitigations(riskId: string): Promise<RiskMitigation[]> {
    try {
      return await riskServiceClient.get<RiskMitigation[]>(`/api/risks/${riskId}/mitigations`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get mitigations for risk ${riskId}:`, error);
      throw new Error(`Failed to retrieve risk mitigations: ${error.message}`);
    }
  }

  async getRiskMetrics(): Promise<RiskMetrics> {
    try {
      return await riskServiceClient.get<RiskMetrics>('/api/risks/metrics', {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get risk metrics:', error);
      throw new Error(`Failed to retrieve risk metrics: ${error.message}`);
    }
  }

  async getHighRisks(limit: number = 10): Promise<Risk[]> {
    try {
      return await riskServiceClient.get<Risk[]>('/api/risks/high-priority', {
        params: { limit },
        cacheTtl: 180 // Cache for 3 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get high risks:', error);
      throw new Error(`Failed to retrieve high risks: ${error.message}`);
    }
  }

  // Graceful fallback methods
  async getRiskSafely(riskId: string): Promise<Risk | null> {
    try {
      return await this.getRisk(riskId);
    } catch (error) {
      logger.warn(`Failed to get risk ${riskId}, returning null:`, error);
      return null;
    }
  }

  async getProjectRisksSafely(projectId: string): Promise<Risk[]> {
    try {
      return await this.getProjectRisks(projectId);
    } catch (error) {
      logger.warn(`Failed to get project risks for ${projectId}, returning empty array:`, error);
      return [];
    }
  }

  async getRiskMetricsSafely(): Promise<RiskMetrics> {
    try {
      return await this.getRiskMetrics();
    } catch (error) {
      logger.warn('Failed to get risk metrics, returning defaults:', error);
      return {
        totalRisks: 0,
        highRisks: 0,
        mediumRisks: 0,
        lowRisks: 0,
        risksByCategory: {},
        risksByStatus: {},
        averageRiskScore: 0
      };
    }
  }
}

export const riskService = new RiskServiceClient();