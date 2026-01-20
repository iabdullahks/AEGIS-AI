import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { RiskService } from './RiskService';
import { RiskCategory, RiskSeverity, RiskLikelihood } from '../types/risk';
import logger from '../utils/logger';

interface ExternalRisk {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  source: 'MIT' | 'IBM';
  metadata?: Record<string, any>;
}

export class ExternalRiskRepositoryService {
  private mitClient: AxiosInstance;
  private ibmClient: AxiosInstance;
  private riskService: RiskService;

  constructor() {
    this.riskService = new RiskService();

    // Initialize MIT client
    this.mitClient = axios.create({
      baseURL: config.externalRiskRepos.mitUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        ...(config.externalRiskRepos.apiKey && {
          'Authorization': `Bearer ${config.externalRiskRepos.apiKey}`
        })
      }
    });

    // Initialize IBM client
    this.ibmClient = axios.create({
      baseURL: config.externalRiskRepos.ibmUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        ...(config.externalRiskRepos.apiKey && {
          'Authorization': `Bearer ${config.externalRiskRepos.apiKey}`
        })
      }
    });
  }

  /**
   * Map external risk category to internal category
   */
  private mapCategory(externalCategory: string): RiskCategory {
    const categoryMap: Record<string, RiskCategory> = {
      'technical': RiskCategory.TECHNICAL,
      'operational': RiskCategory.OPERATIONAL,
      'compliance': RiskCategory.COMPLIANCE,
      'security': RiskCategory.SECURITY,
      'privacy': RiskCategory.PRIVACY,
      'ethical': RiskCategory.ETHICAL,
      'ethics': RiskCategory.ETHICAL,
      'financial': RiskCategory.FINANCIAL,
      'reputational': RiskCategory.REPUTATIONAL,
      'reputation': RiskCategory.REPUTATIONAL
    };

    const normalized = externalCategory.toLowerCase();
    return categoryMap[normalized] || RiskCategory.OPERATIONAL;
  }

  /**
   * Map external severity to internal severity
   */
  private mapSeverity(externalSeverity: string): RiskSeverity {
    const severityMap: Record<string, RiskSeverity> = {
      'critical': RiskSeverity.CRITICAL,
      'high': RiskSeverity.HIGH,
      'medium': RiskSeverity.MEDIUM,
      'moderate': RiskSeverity.MEDIUM,
      'low': RiskSeverity.LOW,
      'minimal': RiskSeverity.LOW
    };

    const normalized = externalSeverity.toLowerCase();
    return severityMap[normalized] || RiskSeverity.MEDIUM;
  }

  /**
   * Fetch risks from MIT AI Risk Repository
   */
  async fetchMITRisks(filters?: {
    category?: string;
    severity?: string;
  }): Promise<ExternalRisk[]> {
    try {
      if (!config.externalRiskRepos.mitUrl) {
        logger.warn('MIT Risk Repository URL not configured');
        return [];
      }

      logger.info('Fetching risks from MIT repository', { filters });

      const response = await this.mitClient.get('/risks', {
        params: filters
      });

      const risks: ExternalRisk[] = response.data.map((risk: any) => ({
        id: risk.id || risk.risk_id,
        title: risk.title || risk.name,
        description: risk.description || risk.details,
        category: risk.category || 'operational',
        severity: risk.severity || risk.risk_level || 'medium',
        source: 'MIT' as const,
        metadata: {
          originalData: risk,
          fetchedAt: new Date().toISOString()
        }
      }));

      logger.info(`Fetched ${risks.length} risks from MIT repository`);
      return risks;
    } catch (error) {
      logger.error('Error fetching risks from MIT repository:', error);
      
      // Return empty array instead of throwing to allow graceful degradation
      if (axios.isAxiosError(error)) {
        logger.error('MIT API Error:', {
          status: error.response?.status,
          message: error.message
        });
      }
      
      return [];
    }
  }

  /**
   * Fetch risks from IBM AI Risk Repository
   */
  async fetchIBMRisks(filters?: {
    category?: string;
    severity?: string;
  }): Promise<ExternalRisk[]> {
    try {
      if (!config.externalRiskRepos.ibmUrl) {
        logger.warn('IBM Risk Repository URL not configured');
        return [];
      }

      logger.info('Fetching risks from IBM repository', { filters });

      const response = await this.ibmClient.get('/api/risks', {
        params: filters
      });

      const risks: ExternalRisk[] = response.data.risks.map((risk: any) => ({
        id: risk.id || risk.riskId,
        title: risk.title || risk.riskName,
        description: risk.description || risk.riskDescription,
        category: risk.category || risk.riskCategory || 'operational',
        severity: risk.severity || risk.riskSeverity || 'medium',
        source: 'IBM' as const,
        metadata: {
          originalData: risk,
          fetchedAt: new Date().toISOString()
        }
      }));

      logger.info(`Fetched ${risks.length} risks from IBM repository`);
      return risks;
    } catch (error) {
      logger.error('Error fetching risks from IBM repository:', error);
      
      // Return empty array instead of throwing to allow graceful degradation
      if (axios.isAxiosError(error)) {
        logger.error('IBM API Error:', {
          status: error.response?.status,
          message: error.message
        });
      }
      
      return [];
    }
  }

  /**
   * Fetch risks from all external repositories
   */
  async fetchAllExternalRisks(filters?: {
    category?: string;
    severity?: string;
  }): Promise<ExternalRisk[]> {
    try {
      const [mitRisks, ibmRisks] = await Promise.all([
        this.fetchMITRisks(filters),
        this.fetchIBMRisks(filters)
      ]);

      const allRisks = [...mitRisks, ...ibmRisks];
      logger.info(`Fetched total of ${allRisks.length} risks from external repositories`);

      return allRisks;
    } catch (error) {
      logger.error('Error fetching risks from external repositories:', error);
      throw error;
    }
  }

  /**
   * Import external risk into internal system
   */
  async importExternalRisk(
    externalRisk: ExternalRisk,
    ownerId: string,
    relatedEntityType: 'project' | 'model' | 'vendor',
    relatedEntityId: string
  ): Promise<any> {
    try {
      const category = this.mapCategory(externalRisk.category);
      const severity = this.mapSeverity(externalRisk.severity);

      // Create risk in internal system
      const risk = await this.riskService.createRisk({
        title: `[${externalRisk.source}] ${externalRisk.title}`,
        description: `${externalRisk.description}\n\nSource: ${externalRisk.source} Risk Repository\nExternal ID: ${externalRisk.id}`,
        category,
        severity,
        likelihood: RiskLikelihood.MEDIUM, // Default likelihood
        ownerId,
        relatedEntityType,
        relatedEntityId
      });

      logger.info(`Imported external risk: ${externalRisk.id} -> ${risk.id}`, {
        externalId: externalRisk.id,
        internalId: risk.id,
        source: externalRisk.source
      });

      return risk;
    } catch (error) {
      logger.error('Error importing external risk:', error);
      throw error;
    }
  }

  /**
   * Sync risks from external repositories for a specific entity
   */
  async syncExternalRisks(
    ownerId: string,
    relatedEntityType: 'project' | 'model' | 'vendor',
    relatedEntityId: string,
    filters?: {
      category?: string;
      severity?: string;
    }
  ): Promise<{
    imported: number;
    failed: number;
    total: number;
  }> {
    try {
      logger.info('Starting external risk sync', {
        ownerId,
        relatedEntityType,
        relatedEntityId,
        filters
      });

      const externalRisks = await this.fetchAllExternalRisks(filters);

      let imported = 0;
      let failed = 0;

      for (const externalRisk of externalRisks) {
        try {
          await this.importExternalRisk(
            externalRisk,
            ownerId,
            relatedEntityType,
            relatedEntityId
          );
          imported++;
        } catch (error) {
          logger.error(`Failed to import risk ${externalRisk.id}:`, error);
          failed++;
        }
      }

      const result = {
        imported,
        failed,
        total: externalRisks.length
      };

      logger.info('External risk sync completed', result);

      return result;
    } catch (error) {
      logger.error('Error syncing external risks:', error);
      throw error;
    }
  }

  /**
   * Search external risks by keyword
   */
  async searchExternalRisks(keyword: string): Promise<ExternalRisk[]> {
    try {
      logger.info('Searching external risks', { keyword });

      const allRisks = await this.fetchAllExternalRisks();

      // Filter risks by keyword in title or description
      const searchTerm = keyword.toLowerCase();
      const filteredRisks = allRisks.filter(risk => 
        risk.title.toLowerCase().includes(searchTerm) ||
        risk.description.toLowerCase().includes(searchTerm)
      );

      logger.info(`Found ${filteredRisks.length} risks matching keyword "${keyword}"`);

      return filteredRisks;
    } catch (error) {
      logger.error('Error searching external risks:', error);
      throw error;
    }
  }
}
