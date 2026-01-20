import { Op } from 'sequelize';
import { ReportTemplate } from '../models';
import { ReportType, ReportFormat } from '../types/reporting';
import logger from '../utils/logger';

export interface CreateReportTemplateRequest {
  name: string;
  description?: string;
  type: ReportType;
  format: ReportFormat;
  template: string;
  variables?: string[];
  isDefault?: boolean;
  version?: string;
  createdBy: string;
}

export interface ReportTemplateFilter {
  type?: ReportType;
  format?: ReportFormat;
  isDefault?: boolean;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

export class ReportTemplateService {
  async createTemplate(request: CreateReportTemplateRequest): Promise<ReportTemplate> {
    try {
      logger.info(`Creating report template: ${request.name}`);

      // If this is set as default, unset other defaults for the same type/format
      if (request.isDefault) {
        await ReportTemplate.update(
          { isDefault: false },
          {
            where: {
              type: request.type,
              format: request.format,
              isDefault: true,
            },
          }
        );
      }

      const template = await ReportTemplate.create({
        name: request.name,
        description: request.description,
        type: request.type,
        format: request.format,
        template: request.template,
        variables: request.variables || [],
        isDefault: request.isDefault || false,
        isActive: true,
        version: request.version || '1.0.0',
        createdBy: request.createdBy,
      });

      return template;
    } catch (error) {
      logger.error('Failed to create report template:', error);
      throw error;
    }
  }

  async getTemplate(templateId: string): Promise<ReportTemplate | null> {
    try {
      return await ReportTemplate.findByPk(templateId);
    } catch (error) {
      logger.error(`Failed to get report template ${templateId}:`, error);
      throw error;
    }
  }

  async getTemplates(filter: ReportTemplateFilter = {}): Promise<{ templates: ReportTemplate[]; total: number }> {
    try {
      const where: any = {};

      if (filter.type) {
        where.type = filter.type;
      }

      if (filter.format) {
        where.format = filter.format;
      }

      if (filter.isDefault !== undefined) {
        where.isDefault = filter.isDefault;
      }

      if (filter.isActive !== undefined) {
        where.isActive = filter.isActive;
      }

      const { count, rows } = await ReportTemplate.findAndCountAll({
        where,
        order: [['isDefault', 'DESC'], ['name', 'ASC']],
        limit: filter.limit || 50,
        offset: filter.offset || 0,
      });

      return {
        templates: rows,
        total: count,
      };
    } catch (error) {
      logger.error('Failed to get report templates:', error);
      throw error;
    }
  }

  async updateTemplate(templateId: string, updates: Partial<ReportTemplate>): Promise<ReportTemplate> {
    try {
      const template = await ReportTemplate.findByPk(templateId);
      if (!template) {
        throw new Error('Report template not found');
      }

      // If setting as default, unset other defaults for the same type/format
      if (updates.isDefault && !template.isDefault) {
        await ReportTemplate.update(
          { isDefault: false },
          {
            where: {
              type: template.type,
              format: template.format,
              isDefault: true,
              id: { [Op.ne]: templateId },
            },
          }
        );
      }

      await template.update(updates);
      return template;
    } catch (error) {
      logger.error(`Failed to update report template ${templateId}:`, error);
      throw error;
    }
  }

  async deleteTemplate(templateId: string): Promise<void> {
    try {
      const template = await ReportTemplate.findByPk(templateId);
      if (!template) {
        throw new Error('Report template not found');
      }

      await template.destroy();
      logger.info(`Report template ${templateId} deleted successfully`);
    } catch (error) {
      logger.error(`Failed to delete report template ${templateId}:`, error);
      throw error;
    }
  }

  async getDefaultTemplate(type: ReportType, format: ReportFormat): Promise<ReportTemplate | null> {
    try {
      return await ReportTemplate.findOne({
        where: {
          type,
          format,
          isDefault: true,
          isActive: true,
        },
      });
    } catch (error) {
      logger.error(`Failed to get default template for ${type}/${format}:`, error);
      throw error;
    }
  }

  async duplicateTemplate(templateId: string, newName: string, createdBy: string): Promise<ReportTemplate> {
    try {
      const originalTemplate = await ReportTemplate.findByPk(templateId);
      if (!originalTemplate) {
        throw new Error('Report template not found');
      }

      const duplicatedTemplate = await ReportTemplate.create({
        name: newName,
        description: originalTemplate.description,
        type: originalTemplate.type,
        format: originalTemplate.format,
        template: originalTemplate.template,
        variables: originalTemplate.variables,
        isDefault: false, // Duplicated templates are never default
        isActive: true,
        version: '1.0.0', // Reset version for duplicated template
        createdBy,
      });

      return duplicatedTemplate;
    } catch (error) {
      logger.error(`Failed to duplicate report template ${templateId}:`, error);
      throw error;
    }
  }

  async validateTemplate(template: string, variables: string[]): Promise<{ isValid: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      // Check for required template structure
      if (!template.trim()) {
        errors.push('Template content cannot be empty');
      }

      // Check for variable placeholders
      const placeholderRegex = /\{\{(\w+)\}\}/g;
      const foundVariables = new Set<string>();
      let match;

      while ((match = placeholderRegex.exec(template)) !== null) {
        foundVariables.add(match[1]);
      }

      // Check if all declared variables are used
      variables.forEach(variable => {
        if (!foundVariables.has(variable)) {
          errors.push(`Declared variable '${variable}' is not used in template`);
        }
      });

      // Check if all used variables are declared
      foundVariables.forEach(variable => {
        if (!variables.includes(variable)) {
          errors.push(`Variable '${variable}' is used but not declared`);
        }
      });

      return {
        isValid: errors.length === 0,
        errors,
      };
    } catch (error) {
      logger.error('Failed to validate template:', error);
      return {
        isValid: false,
        errors: ['Template validation failed'],
      };
    }
  }
}

export default ReportTemplateService;