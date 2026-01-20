import { Op } from 'sequelize';
import { PolicyTemplate } from '../models';
import {
  PolicyTemplateAttributes,
  CreatePolicyTemplateDTO,
  UpdatePolicyTemplateDTO,
  PolicyCategory,
  ComplianceFramework,
  PaginationParams,
  PaginatedResponse,
} from '../types/policy';

export class PolicyTemplateRepository {
  async create(data: CreatePolicyTemplateDTO): Promise<PolicyTemplate> {
    return await PolicyTemplate.create(data);
  }

  async findById(id: string): Promise<PolicyTemplate | null> {
    return await PolicyTemplate.findByPk(id);
  }

  async findAll(
    category?: PolicyCategory,
    framework?: ComplianceFramework,
    isActive?: boolean,
    pagination?: PaginationParams
  ): Promise<PaginatedResponse<PolicyTemplate>> {
    const where: any = {};

    if (category) {
      where.category = category;
    }

    if (framework) {
      where.framework = framework;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const offset = pagination ? (pagination.page - 1) * pagination.limit : 0;
    const limit = pagination?.limit || 100;
    const order: any = [[pagination?.sortBy || 'createdAt', pagination?.sortOrder || 'DESC']];

    const { count, rows } = await PolicyTemplate.findAndCountAll({
      where,
      limit,
      offset,
      order,
    });

    return {
      data: rows,
      pagination: {
        page: pagination?.page || 1,
        limit,
        total: count,
        totalPages: Math.ceil(count / limit),
      },
    };
  }

  async update(id: string, data: UpdatePolicyTemplateDTO): Promise<PolicyTemplate | null> {
    const template = await PolicyTemplate.findByPk(id);
    if (!template) {
      return null;
    }

    await template.update(data);
    return template;
  }

  async delete(id: string): Promise<boolean> {
    const template = await PolicyTemplate.findByPk(id);
    if (!template) {
      return false;
    }

    await template.destroy();
    return true;
  }

  async findByCategory(category: PolicyCategory): Promise<PolicyTemplate[]> {
    return await PolicyTemplate.findAll({
      where: { category, isActive: true },
      order: [['name', 'ASC']],
    });
  }

  async findByFramework(framework: ComplianceFramework): Promise<PolicyTemplate[]> {
    return await PolicyTemplate.findAll({
      where: { framework, isActive: true },
      order: [['name', 'ASC']],
    });
  }

  async search(searchTerm: string): Promise<PolicyTemplate[]> {
    return await PolicyTemplate.findAll({
      where: {
        isActive: true,
        [Op.or]: [
          { name: { [Op.iLike]: `%${searchTerm}%` } },
          { description: { [Op.iLike]: `%${searchTerm}%` } },
        ],
      },
      order: [['name', 'ASC']],
    });
  }

  async activate(id: string): Promise<PolicyTemplate | null> {
    const template = await PolicyTemplate.findByPk(id);
    if (!template) {
      return null;
    }

    await template.update({ isActive: true });
    return template;
  }

  async deactivate(id: string): Promise<PolicyTemplate | null> {
    const template = await PolicyTemplate.findByPk(id);
    if (!template) {
      return null;
    }

    await template.update({ isActive: false });
    return template;
  }
}

export default PolicyTemplateRepository;
