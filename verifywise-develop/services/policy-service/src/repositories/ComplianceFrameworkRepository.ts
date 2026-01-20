import { ComplianceFramework } from '../models';
import {
  ComplianceFrameworkAttributes,
  ComplianceFramework as ComplianceFrameworkEnum,
  PaginationParams,
  PaginatedResponse,
} from '../types/policy';

export class ComplianceFrameworkRepository {
  async create(data: Omit<ComplianceFrameworkAttributes, 'id' | 'createdAt' | 'updatedAt'>): Promise<ComplianceFramework> {
    return await ComplianceFramework.create(data);
  }

  async findById(id: string): Promise<ComplianceFramework | null> {
    return await ComplianceFramework.findByPk(id, {
      include: ['controlMappings'],
    });
  }

  async findByCode(code: ComplianceFrameworkEnum): Promise<ComplianceFramework | null> {
    return await ComplianceFramework.findOne({
      where: { code },
      include: ['controlMappings'],
    });
  }

  async findAll(
    isActive?: boolean,
    pagination?: PaginationParams
  ): Promise<PaginatedResponse<ComplianceFramework>> {
    const where: any = {};

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const offset = pagination ? (pagination.page - 1) * pagination.limit : 0;
    const limit = pagination?.limit || 100;
    const order: any = [[pagination?.sortBy || 'name', pagination?.sortOrder || 'ASC']];

    const { count, rows } = await ComplianceFramework.findAndCountAll({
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

  async update(
    id: string,
    data: Partial<ComplianceFrameworkAttributes>
  ): Promise<ComplianceFramework | null> {
    const framework = await ComplianceFramework.findByPk(id);
    if (!framework) {
      return null;
    }

    await framework.update(data);
    return framework;
  }

  async delete(id: string): Promise<boolean> {
    const framework = await ComplianceFramework.findByPk(id);
    if (!framework) {
      return false;
    }

    await framework.destroy();
    return true;
  }

  async activate(id: string): Promise<ComplianceFramework | null> {
    const framework = await ComplianceFramework.findByPk(id);
    if (!framework) {
      return null;
    }

    await framework.update({ isActive: true });
    return framework;
  }

  async deactivate(id: string): Promise<ComplianceFramework | null> {
    const framework = await ComplianceFramework.findByPk(id);
    if (!framework) {
      return null;
    }

    await framework.update({ isActive: false });
    return framework;
  }
}

export default ComplianceFrameworkRepository;
