import { Op, WhereOptions, FindOptions, Transaction } from 'sequelize';
import { Model, ModelVersion, ModelMetrics, ModelDeployment } from '../models';
import { 
  ModelCreationAttributes, 
  ModelUpdateAttributes,
  ModelStatus,
  ModelType 
} from '../types/model';

export interface ModelFilters {
  ownerId?: string;
  projectId?: string;
  status?: ModelStatus;
  type?: ModelType;
  search?: string;
  tags?: string[];
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export class ModelRepository {
  async create(data: ModelCreationAttributes, transaction?: Transaction): Promise<Model> {
    return Model.create(data, { transaction });
  }

  async findById(id: string, includeRelations = false): Promise<Model | null> {
    const include = includeRelations ? [
      {
        model: ModelVersion,
        as: 'versions',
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
      },
      {
        model: ModelMetrics,
        as: 'metrics',
      },
      {
        model: ModelDeployment,
        as: 'deployments',
      },
    ] : undefined;

    return Model.findByPk(id, { include });
  }

  async findAll(
    filters: ModelFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<{ models: Model[]; total: number }> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = pagination;

    const where: WhereOptions = {};

    // Apply filters
    if (filters.ownerId) {
      where.ownerId = filters.ownerId;
    }

    if (filters.projectId) {
      where.projectId = filters.projectId;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.search) {
      (where as any)[Op.or] = [
        { name: { [Op.iLike]: `%${filters.search}%` } },
        { description: { [Op.iLike]: `%${filters.search}%` } },
        { framework: { [Op.iLike]: `%${filters.search}%` } },
      ];
    }

    if (filters.tags && filters.tags.length > 0) {
      where.tags = {
        [Op.overlap]: filters.tags,
      };
    }

    const options: FindOptions = {
      where,
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      include: [
        {
          model: ModelVersion,
          as: 'versions',
          limit: 1,
          order: [['createdAt', 'DESC']],
        },
      ],
    };

    const { rows: models, count: total } = await Model.findAndCountAll(options);

    return { models, total };
  }

  async update(
    id: string,
    data: ModelUpdateAttributes,
    transaction?: Transaction
  ): Promise<Model | null> {
    const [affectedCount] = await Model.update(data, {
      where: { id },
      transaction,
    });

    if (affectedCount === 0) {
      return null;
    }

    return this.findById(id);
  }

  async delete(id: string, transaction?: Transaction): Promise<boolean> {
    const affectedCount = await Model.destroy({
      where: { id },
      transaction,
    });

    return affectedCount > 0;
  }

  async findByOwner(ownerId: string): Promise<Model[]> {
    return Model.findAll({
      where: { ownerId },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: ModelVersion,
          as: 'versions',
          limit: 1,
          order: [['createdAt', 'DESC']],
        },
      ],
    });
  }

  async findByProject(projectId: string): Promise<Model[]> {
    return Model.findAll({
      where: { projectId },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: ModelVersion,
          as: 'versions',
          limit: 1,
          order: [['createdAt', 'DESC']],
        },
      ],
    });
  }

  async findByStatus(status: ModelStatus): Promise<Model[]> {
    return Model.findAll({
      where: { status },
      order: [['createdAt', 'DESC']],
    });
  }

  async updateStatus(
    id: string,
    status: ModelStatus,
    transaction?: Transaction
  ): Promise<Model | null> {
    return this.update(id, { status }, transaction);
  }

  async exists(id: string): Promise<boolean> {
    const count = await Model.count({ where: { id } });
    return count > 0;
  }

  async getModelStats(ownerId?: string): Promise<{
    total: number;
    byStatus: Record<ModelStatus, number>;
    byType: Record<ModelType, number>;
  }> {
    const where: WhereOptions = ownerId ? { ownerId } : {};

    const [total, statusCounts, typeCounts] = await Promise.all([
      Model.count({ where }),
      Model.findAll({
        where,
        attributes: [
          'status',
          [Model.sequelize!.fn('COUNT', '*'), 'count'],
        ],
        group: ['status'],
        raw: true,
      }),
      Model.findAll({
        where,
        attributes: [
          'type',
          [Model.sequelize!.fn('COUNT', '*'), 'count'],
        ],
        group: ['type'],
        raw: true,
      }),
    ]);

    const byStatus = Object.values(ModelStatus).reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {} as Record<ModelStatus, number>);

    const byType = Object.values(ModelType).reduce((acc, type) => {
      acc[type] = 0;
      return acc;
    }, {} as Record<ModelType, number>);

    statusCounts.forEach((item: any) => {
      byStatus[item.status as ModelStatus] = parseInt(item.count, 10);
    });

    typeCounts.forEach((item: any) => {
      byType[item.type as ModelType] = parseInt(item.count, 10);
    });

    return { total, byStatus, byType };
  }
}

export default new ModelRepository();