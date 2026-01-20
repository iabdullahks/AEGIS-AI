import { Op } from 'sequelize';
import { Policy, PolicyVersion } from '../models';
import {
  PolicyAttributes,
  CreatePolicyDTO,
  UpdatePolicyDTO,
  PolicyFilter,
  PaginationParams,
  PaginatedResponse,
  PolicyStatus,
} from '../types/policy';

export class PolicyRepository {
  async create(data: CreatePolicyDTO): Promise<Policy> {
    const policy = await Policy.create({
      ...data,
      version: '1.0.0',
      status: PolicyStatus.DRAFT,
    });
    return policy;
  }

  async findById(id: string): Promise<Policy | null> {
    return await Policy.findByPk(id, {
      include: [
        {
          association: 'versions',
          limit: 10,
          order: [['createdAt', 'DESC']],
        },
        {
          association: 'controlMappings',
          include: ['framework'],
        },
      ],
    });
  }

  async findAll(
    filter: PolicyFilter,
    pagination: PaginationParams
  ): Promise<PaginatedResponse<Policy>> {
    const where: any = {};

    if (filter.status) {
      where.status = filter.status;
    }

    if (filter.category) {
      where.category = filter.category;
    }

    if (filter.ownerId) {
      where.ownerId = filter.ownerId;
    }

    if (filter.tags && filter.tags.length > 0) {
      where.tags = {
        [Op.overlap]: filter.tags,
      };
    }

    if (filter.search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${filter.search}%` } },
        { description: { [Op.iLike]: `%${filter.search}%` } },
      ];
    }

    const offset = (pagination.page - 1) * pagination.limit;
    const order: any = [[pagination.sortBy || 'createdAt', pagination.sortOrder || 'DESC']];

    const { count, rows } = await Policy.findAndCountAll({
      where,
      limit: pagination.limit,
      offset,
      order,
    });

    return {
      data: rows,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: count,
        totalPages: Math.ceil(count / pagination.limit),
      },
    };
  }

  async update(id: string, data: UpdatePolicyDTO): Promise<Policy | null> {
    const policy = await Policy.findByPk(id);
    if (!policy) {
      return null;
    }

    await policy.update(data);
    return policy;
  }

  async delete(id: string): Promise<boolean> {
    const policy = await Policy.findByPk(id);
    if (!policy) {
      return false;
    }

    await policy.destroy();
    return true;
  }

  async findByOwnerId(ownerId: string): Promise<Policy[]> {
    return await Policy.findAll({
      where: { ownerId },
      order: [['createdAt', 'DESC']],
    });
  }

  async findByStatus(status: PolicyStatus): Promise<Policy[]> {
    return await Policy.findAll({
      where: { status },
      order: [['createdAt', 'DESC']],
    });
  }

  async updateStatus(id: string, status: PolicyStatus): Promise<Policy | null> {
    const policy = await Policy.findByPk(id);
    if (!policy) {
      return null;
    }

    await policy.update({ status });
    return policy;
  }

  async approve(id: string, approvedBy: string): Promise<Policy | null> {
    const policy = await Policy.findByPk(id);
    if (!policy) {
      return null;
    }

    await policy.update({
      status: PolicyStatus.APPROVED,
      approvedBy,
      approvedAt: new Date(),
    });

    return policy;
  }

  async publish(id: string): Promise<Policy | null> {
    const policy = await Policy.findByPk(id);
    if (!policy) {
      return null;
    }

    if (policy.status !== PolicyStatus.APPROVED) {
      throw new Error('Policy must be approved before publishing');
    }

    await policy.update({
      status: PolicyStatus.PUBLISHED,
    });

    return policy;
  }

  async archive(id: string): Promise<Policy | null> {
    const policy = await Policy.findByPk(id);
    if (!policy) {
      return null;
    }

    await policy.update({
      status: PolicyStatus.ARCHIVED,
    });

    return policy;
  }

  async createVersion(
    policyId: string,
    content: string,
    changes: string,
    createdBy: string
  ): Promise<PolicyVersion> {
    const policy = await Policy.findByPk(policyId);
    if (!policy) {
      throw new Error('Policy not found');
    }

    // Increment version
    const versionParts = policy.version.split('.');
    const major = parseInt(versionParts[0]);
    const minor = parseInt(versionParts[1]);
    const patch = parseInt(versionParts[2]);
    const newVersion = `${major}.${minor}.${patch + 1}`;

    // Create version record
    const version = await PolicyVersion.create({
      policyId,
      version: newVersion,
      content,
      changes,
      createdBy,
    });

    // Update policy version and content
    await policy.update({
      version: newVersion,
      content,
    });

    return version;
  }

  async getVersions(policyId: string): Promise<PolicyVersion[]> {
    return await PolicyVersion.findAll({
      where: { policyId },
      order: [['createdAt', 'DESC']],
    });
  }

  async getVersion(policyId: string, version: string): Promise<PolicyVersion | null> {
    return await PolicyVersion.findOne({
      where: { policyId, version },
    });
  }
}

export default PolicyRepository;
