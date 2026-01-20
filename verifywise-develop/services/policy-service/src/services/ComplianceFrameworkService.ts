import ComplianceFrameworkRepository from '../repositories/ComplianceFrameworkRepository';
import ControlMappingRepository from '../repositories/ControlMappingRepository';
import {
  ComplianceFramework,
  ComplianceFrameworkAttributes,
  ComplianceFramework as ComplianceFrameworkEnum,
  ControlMapping,
  CreateControlMappingDTO,
  PaginationParams,
  PaginatedResponse,
} from '../types/policy';
import logger from '../utils/logger';

export class ComplianceFrameworkService {
  private frameworkRepository: ComplianceFrameworkRepository;
  private mappingRepository: ControlMappingRepository;

  constructor() {
    this.frameworkRepository = new ComplianceFrameworkRepository();
    this.mappingRepository = new ControlMappingRepository();
  }

  async createFramework(
    data: Omit<ComplianceFrameworkAttributes, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ComplianceFramework> {
    try {
      logger.info('Creating new compliance framework', { name: data.name });
      const framework = await this.frameworkRepository.create(data);
      logger.info('Compliance framework created successfully', { frameworkId: framework.id });
      return framework;
    } catch (error) {
      logger.error('Error creating compliance framework', { error });
      throw error;
    }
  }

  async getFrameworkById(id: string): Promise<ComplianceFramework | null> {
    try {
      return await this.frameworkRepository.findById(id);
    } catch (error) {
      logger.error('Error fetching compliance framework', { frameworkId: id, error });
      throw error;
    }
  }

  async getFrameworkByCode(code: ComplianceFrameworkEnum): Promise<ComplianceFramework | null> {
    try {
      return await this.frameworkRepository.findByCode(code);
    } catch (error) {
      logger.error('Error fetching compliance framework by code', { code, error });
      throw error;
    }
  }

  async getFrameworks(
    isActive?: boolean,
    pagination?: PaginationParams
  ): Promise<PaginatedResponse<ComplianceFramework>> {
    try {
      return await this.frameworkRepository.findAll(isActive, pagination);
    } catch (error) {
      logger.error('Error fetching compliance frameworks', { error });
      throw error;
    }
  }

  async updateFramework(
    id: string,
    data: Partial<ComplianceFrameworkAttributes>
  ): Promise<ComplianceFramework | null> {
    try {
      logger.info('Updating compliance framework', { frameworkId: id });
      const framework = await this.frameworkRepository.update(id, data);
      
      if (framework) {
        logger.info('Compliance framework updated successfully', { frameworkId: id });
      }
      
      return framework;
    } catch (error) {
      logger.error('Error updating compliance framework', { frameworkId: id, error });
      throw error;
    }
  }

  async deleteFramework(id: string): Promise<boolean> {
    try {
      logger.info('Deleting compliance framework', { frameworkId: id });
      const result = await this.frameworkRepository.delete(id);
      
      if (result) {
        logger.info('Compliance framework deleted successfully', { frameworkId: id });
      }
      
      return result;
    } catch (error) {
      logger.error('Error deleting compliance framework', { frameworkId: id, error });
      throw error;
    }
  }

  async activateFramework(id: string): Promise<ComplianceFramework | null> {
    try {
      logger.info('Activating compliance framework', { frameworkId: id });
      const framework = await this.frameworkRepository.activate(id);
      
      if (framework) {
        logger.info('Compliance framework activated successfully', { frameworkId: id });
      }
      
      return framework;
    } catch (error) {
      logger.error('Error activating compliance framework', { frameworkId: id, error });
      throw error;
    }
  }

  async deactivateFramework(id: string): Promise<ComplianceFramework | null> {
    try {
      logger.info('Deactivating compliance framework', { frameworkId: id });
      const framework = await this.frameworkRepository.deactivate(id);
      
      if (framework) {
        logger.info('Compliance framework deactivated successfully', { frameworkId: id });
      }
      
      return framework;
    } catch (error) {
      logger.error('Error deactivating compliance framework', { frameworkId: id, error });
      throw error;
    }
  }

  // Control Mapping methods
  async createControlMapping(data: CreateControlMappingDTO): Promise<ControlMapping> {
    try {
      logger.info('Creating control mapping', { policyId: data.policyId, frameworkId: data.frameworkId });
      
      // Check if mapping already exists
      const existing = await this.mappingRepository.findByPolicyAndFramework(
        data.policyId,
        data.frameworkId
      );
      
      if (existing) {
        throw new Error('Control mapping already exists for this policy and framework');
      }
      
      const mapping = await this.mappingRepository.create(data);
      logger.info('Control mapping created successfully', { mappingId: mapping.id });
      return mapping;
    } catch (error) {
      logger.error('Error creating control mapping', { error });
      throw error;
    }
  }

  async getControlMappingById(id: string): Promise<ControlMapping | null> {
    try {
      return await this.mappingRepository.findById(id);
    } catch (error) {
      logger.error('Error fetching control mapping', { mappingId: id, error });
      throw error;
    }
  }

  async getControlMappingsByPolicy(policyId: string): Promise<ControlMapping[]> {
    try {
      return await this.mappingRepository.findByPolicyId(policyId);
    } catch (error) {
      logger.error('Error fetching control mappings by policy', { policyId, error });
      throw error;
    }
  }

  async getControlMappingsByFramework(frameworkId: string): Promise<ControlMapping[]> {
    try {
      return await this.mappingRepository.findByFrameworkId(frameworkId);
    } catch (error) {
      logger.error('Error fetching control mappings by framework', { frameworkId, error });
      throw error;
    }
  }

  async updateControlMapping(
    id: string,
    data: Partial<CreateControlMappingDTO>
  ): Promise<ControlMapping | null> {
    try {
      logger.info('Updating control mapping', { mappingId: id });
      const mapping = await this.mappingRepository.update(id, data);
      
      if (mapping) {
        logger.info('Control mapping updated successfully', { mappingId: id });
      }
      
      return mapping;
    } catch (error) {
      logger.error('Error updating control mapping', { mappingId: id, error });
      throw error;
    }
  }

  async deleteControlMapping(id: string): Promise<boolean> {
    try {
      logger.info('Deleting control mapping', { mappingId: id });
      const result = await this.mappingRepository.delete(id);
      
      if (result) {
        logger.info('Control mapping deleted successfully', { mappingId: id });
      }
      
      return result;
    } catch (error) {
      logger.error('Error deleting control mapping', { mappingId: id, error });
      throw error;
    }
  }
}

export default ComplianceFrameworkService;
