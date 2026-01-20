import { Op, WhereOptions, FindOptions, Transaction } from 'sequelize';
import { ModelVersion, ModelMetrics, ModelDeployment } from '../models';
import { 
  ModelVersionCreationAttributes, 
  ModelVersionUpdateAttributes,
  DeploymentStatus 
} from '../types/model';

export interface ModelVersionFilters {
  modelId?: string;
  deploymentStatus?: DeploymentStatus;
  version?: string;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export class ModelVersionRepository {
  async create(data: ModelVersionCreationAttributes, transaction?: Transaction): Promise<ModelVersion> {
    return ModelVersion.create(data, { transaction });
  }

  async findById(id: string, includeRelations = false): Promise<ModelVersion | null> {
    const include = includeRelations ? [
      {
        model: ModelMetrics,
        as: 'metrics',
      },
      {
        model: ModelDeployment,
        as: 'deployments',
      },
    ] : undefined;

    return ModelVersion.findByPk(id, { include });
  }

  async findAll(
    filters: ModelVersionFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<{ versions: ModelVersion[]; total: number }> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = pagination;

    const where: WhereOptions = {};

    // Apply filters
    if (filters.modelId) {
      where.modelId = filters.modelId;
    }

    if (filters.deploymentStatus) {
      where.deploymentStatus = filters.deploymentStatus;
    }

    if (filters.version) {
      where.version = { [Op.iLike]: `%${filters.version}%` };
    }

    const options: FindOptions = {
      where,
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      include: [
        {
          model: ModelMetrics,
          as: 'metrics',
          limit: 1,
          order: [['createdAt', 'DESC']],
        },
        {
          model: ModelDeployment,
          as: 'deployments',
        },
      ],
    };

    const { rows: versions, count: total } = await ModelVersion.findAndCountAll(options);

    return { versions, total };
  }

  async findByModelId(modelId: string): Promise<ModelVersion[]> {
    return ModelVersion.findAll({
      where: { modelId },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: ModelMetrics,
          as: 'metrics',
          limit: 1,
          order: [['createdAt', 'DESC']],
        },
        {
          model: ModelDeployment,
          as: 'deployments',
        },
      ],
    });
  }

  async findByModelIdAndVersion(modelId: string, version: string): Promise<ModelVersion | null> {
    return ModelVersion.findOne({
      where: { modelId, version },
      include: [
        {
          model: ModelMetrics,
          as: 'metrics',
        },
        {
          model: ModelDeployment,
          as: 'deployments',
        },
      ],
    });
  }

  async getLatestVersion(modelId: string): Promise<ModelVersion | null> {
    return ModelVersion.findOne({
      where: { modelId },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: ModelMetrics,
          as: 'metrics',
          limit: 1,
          order: [['createdAt', 'DESC']],
        },
        {
          model: ModelDeployment,
          as: 'deployments',
        },
      ],
    });
  }

  async update(
    id: string,
    data: ModelVersionUpdateAttributes,
    transaction?: Transaction
  ): Promise<ModelVersion | null> {
    const [affectedCount] = await ModelVersion.update(data, {
      where: { id },
      transaction,
    });

    if (affectedCount === 0) {
      return null;
    }

    return this.findById(id);
  }

  async delete(id: string, transaction?: Transaction): Promise<boolean> {
    const affectedCount = await ModelVersion.destroy({
      where: { id },
      transaction,
    });

    return affectedCount > 0;
  }

  async updateDeploymentStatus(
    id: string,
    status: DeploymentStatus,
    transaction?: Transaction
  ): Promise<ModelVersion | null> {
    return this.update(id, { deploymentStatus: status }, transaction);
  }

  async exists(id: string): Promise<boolean> {
    const count = await ModelVersion.count({ where: { id } });
    return count > 0;
  }

  async existsForModel(modelId: string, version: string): Promise<boolean> {
    const count = await ModelVersion.count({ where: { modelId, version } });
    return count > 0;
  }

  async getVersionCount(modelId: string): Promise<number> {
    return ModelVersion.count({ where: { modelId } });
  }

  async getVersionStats(modelId?: string): Promise<{
    total: number;
    byStatus: Record<DeploymentStatus, number>;
  }> {
    const where: WhereOptions = modelId ? { modelId } : {};

    const [total, statusCounts] = await Promise.all([
      ModelVersion.count({ where }),
      ModelVersion.findAll({
        where,
        attributes: [
          'deploymentStatus',
          [ModelVersion.sequelize!.fn('COUNT', '*'), 'count'],
        ],
        group: ['deploymentStatus'],
        raw: true,
      }),
    ]);

    const byStatus = Object.values(DeploymentStatus).reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {} as Record<DeploymentStatus, number>);

    statusCounts.forEach((item: any) => {
      byStatus[item.deploymentStatus as DeploymentStatus] = parseInt(item.count, 10);
    });

    return { total, byStatus };
  }
}

export default new ModelVersionRepository();