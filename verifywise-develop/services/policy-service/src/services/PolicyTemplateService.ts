import PolicyTemplateRepository from '../repositories/PolicyTemplateRepository';
import {
  PolicyTemplate,
  CreatePolicyTemplateDTO,
  UpdatePolicyTemplateDTO,
  PolicyCategory,
  ComplianceFramework,
  PaginationParams,
  PaginatedResponse,
} from '../types/policy';
import logger from '../utils/logger';

export class PolicyTemplateService {
  private templateRepository: PolicyTemplateRepository;

  constructor() {
    this.templateRepository = new PolicyTemplateRepository();
  }

  async createTemplate(data: CreatePolicyTemplateDTO): Promise<PolicyTemplate> {
    try {
      logger.info('Creating new policy template', { name: data.name });
      const template = await this.templateRepository.create(data);
      logger.info('Policy template created successfully', { templateId: template.id });
      return template;
    } catch (error) {
      logger.error('Error creating policy template', { error });
      throw error;
    }
  }

  async getTemplateById(id: string): Promise<PolicyTemplate | null> {
    try {
      return await this.templateRepository.findById(id);
    } catch (error) {
      logger.error('Error fetching policy template', { templateId: id, error });
      throw error;
    }
  }

  async getTemplates(
    category?: PolicyCategory,
    framework?: ComplianceFramework,
    isActive?: boolean,
    pagination?: PaginationParams
  ): Promise<PaginatedResponse<PolicyTemplate>> {
    try {
      return await this.templateRepository.findAll(category, framework, isActive, pagination);
    } catch (error) {
      logger.error('Error fetching policy templates', { error });
      throw error;
    }
  }

  async updateTemplate(id: string, data: UpdatePolicyTemplateDTO): Promise<PolicyTemplate | null> {
    try {
      logger.info('Updating policy template', { templateId: id });
      const template = await this.templateRepository.update(id, data);
      
      if (template) {
        logger.info('Policy template updated successfully', { templateId: id });
      }
      
      return template;
    } catch (error) {
      logger.error('Error updating policy template', { templateId: id, error });
      throw error;
    }
  }

  async deleteTemplate(id: string): Promise<boolean> {
    try {
      logger.info('Deleting policy template', { templateId: id });
      const result = await this.templateRepository.delete(id);
      
      if (result) {
        logger.info('Policy template deleted successfully', { templateId: id });
      }
      
      return result;
    } catch (error) {
      logger.error('Error deleting policy template', { templateId: id, error });
      throw error;
    }
  }

  async getTemplatesByCategory(category: PolicyCategory): Promise<PolicyTemplate[]> {
    try {
      return await this.templateRepository.findByCategory(category);
    } catch (error) {
      logger.error('Error fetching templates by category', { category, error });
      throw error;
    }
  }

  async getTemplatesByFramework(framework: ComplianceFramework): Promise<PolicyTemplate[]> {
    try {
      return await this.templateRepository.findByFramework(framework);
    } catch (error) {
      logger.error('Error fetching templates by framework', { framework, error });
      throw error;
    }
  }

  async searchTemplates(searchTerm: string): Promise<PolicyTemplate[]> {
    try {
      return await this.templateRepository.search(searchTerm);
    } catch (error) {
      logger.error('Error searching templates', { searchTerm, error });
      throw error;
    }
  }

  async substituteVariables(templateId: string, variables: Record<string, string>): Promise<string> {
    try {
      const template = await this.templateRepository.findById(templateId);
      if (!template) {
        throw new Error('Template not found');
      }

      let content = template.content;

      // Replace variables in the format {{variable_name}}
      for (const [key, value] of Object.entries(variables)) {
        const regex = new RegExp(`{{${key}}}`, 'g');
        content = content.replace(regex, value);
      }

      // Check for any remaining unsubstituted variables
      const remainingVariables = content.match(/{{([^}]+)}}/g);
      if (remainingVariables) {
        logger.warn('Template has unsubstituted variables', {
          templateId,
          remainingVariables,
        });
      }

      return content;
    } catch (error) {
      logger.error('Error substituting template variables', { templateId, error });
      throw error;
    }
  }

  async activateTemplate(id: string): Promise<PolicyTemplate | null> {
    try {
      logger.info('Activating policy template', { templateId: id });
      const template = await this.templateRepository.activate(id);
      
      if (template) {
        logger.info('Policy template activated successfully', { templateId: id });
      }
      
      return template;
    } catch (error) {
      logger.error('Error activating policy template', { templateId: id, error });
      throw error;
    }
  }

  async deactivateTemplate(id: string): Promise<PolicyTemplate | null> {
    try {
      logger.info('Deactivating policy template', { templateId: id });
      const template = await this.templateRepository.deactivate(id);
      
      if (template) {
        logger.info('Policy template deactivated successfully', { templateId: id });
      }
      
      return template;
    } catch (error) {
      logger.error('Error deactivating policy template', { templateId: id, error });
      throw error;
    }
  }
}

export default PolicyTemplateService;
