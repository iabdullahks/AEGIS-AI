import { Op, WhereOptions, FindOptions, Transaction } from 'sequelize';
import { ModelMetrics } from '../models';
import { 
  ModelMetricsCreationAttributes, 
  ModelMetricsUpdateAttributes 
} from '../types/model';

export interface ModelMetricsFilters {
  modelId?: string;
  versionId?: string;
  evaluationContext?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export class ModelMetricsRepository {
  async create(data: ModelMetricsCreationAttributes, transaction?: Transaction): Promise<ModelMetrics> {
    return ModelMetrics.create(data, { transaction });
  }

  async findById(id: string): Promise<ModelMetrics | null> {
    return ModelMetrics.findByPk(id);
  }

  async findAll(
    filters: ModelMetricsFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<{ metrics: ModelMetrics[]; total: number }> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'evaluationDate',
      sortOrder = 'DESC',
    } = pagination;

    const where: WhereOptions = {};

    // Apply filters
    if (filters.modelId) {
      where.modelId = filters.modelId;
    }

    if (filters.versionId) {
      where.versionId = filters.versionId;
    }

    if (filters.evaluationContext) {
      where.evaluationContext = { [Op.iLike]: `%${filters.evaluationContext}%` };
    }

    if (filters.dateFrom || filters.dateTo) {
      where.evaluationDate = {};
      if (filters.dateFrom) {
        where.evaluationDate[Op.gte] = filters.dateFrom;
      }
      if (filters.dateTo) {
        where.evaluationDate[Op.lte] = filters.dateTo;
      }
    }

    const options: FindOptions = {
      where,
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
    };

    const { rows: metrics, count: total } = await ModelMetrics.findAndCountAll(options);

    return { metrics, total };
  }

  async findByModelId(modelId: string): Promise<ModelMetrics[]> {
    return ModelMetrics.findAll({
      where: { modelId },
      order: [['evaluationDate', 'DESC']],
    });
  }

  async findByVersionId(versionId: string): Promise<ModelMetrics[]> {
    return ModelMetrics.findAll({
      where: { versionId },
      order: [['evaluationDate', 'DESC']],
    });
  }

  async findLatestByModelId(modelId: string): Promise<ModelMetrics | null> {
    return ModelMetrics.findOne({
      where: { modelId },
      order: [['evaluationDate', 'DESC']],
    });
  }

  async findLatestByVersionId(versionId: string): Promise<ModelMetrics | null> {
    return ModelMetrics.findOne({
      where: { versionId },
      order: [['evaluationDate', 'DESC']],
    });
  }

  async update(
    id: string,
    data: ModelMetricsUpdateAttributes,
    transaction?: Transaction
  ): Promise<ModelMetrics | null> {
    const [affectedCount] = await ModelMetrics.update(data, {
      where: { id },
      transaction,
    });

    if (affectedCount === 0) {
      return null;
    }

    return this.findById(id);
  }

  async delete(id: string, transaction?: Transaction): Promise<boolean> {
    const affectedCount = await ModelMetrics.destroy({
      where: { id },
      transaction,
    });

    return affectedCount > 0;
  }

  async exists(id: string): Promise<boolean> {
    const count = await ModelMetrics.count({ where: { id } });
    return count > 0;
  }

  async getMetricsHistory(
    modelId: string,
    versionId?: string,
    limit = 10
  ): Promise<ModelMetrics[]> {
    const where: WhereOptions = { modelId };
    if (versionId) {
      where.versionId = versionId;
    }

    return ModelMetrics.findAll({
      where,
      order: [['evaluationDate', 'DESC']],
      limit,
    });
  }

  async getAggregatedMetrics(
    modelId: string,
    versionId?: string
  ): Promise<{
    count: number;
    averages: {
      accuracy?: number;
      precision?: number;
      recall?: number;
      f1Score?: number;
      auc?: number;
      rmse?: number;
      mae?: number;
    };
    latest: ModelMetrics | null;
  }> {
    const where: WhereOptions = { modelId };
    if (versionId) {
      where.versionId = versionId;
    }

    const [count, aggregates, latest] = await Promise.all([
      ModelMetrics.count({ where }),
      ModelMetrics.findAll({
        where,
        attributes: [
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('accuracy')), 'avgAccuracy'],
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('precision')), 'avgPrecision'],
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('recall')), 'avgRecall'],
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('f1Score')), 'avgF1Score'],
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('auc')), 'avgAuc'],
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('rmse')), 'avgRmse'],
          [ModelMetrics.sequelize!.fn('AVG', ModelMetrics.sequelize!.col('mae')), 'avgMae'],
        ],
        raw: true,
      }),
      ModelMetrics.findOne({
        where,
        order: [['evaluationDate', 'DESC']],
      }),
    ]);

    const averages = aggregates[0] as any;

    return {
      count,
      averages: {
        accuracy: averages.avgAccuracy ? parseFloat(averages.avgAccuracy) : undefined,
        precision: averages.avgPrecision ? parseFloat(averages.avgPrecision) : undefined,
        recall: averages.avgRecall ? parseFloat(averages.avgRecall) : undefined,
        f1Score: averages.avgF1Score ? parseFloat(averages.avgF1Score) : undefined,
        auc: averages.avgAuc ? parseFloat(averages.avgAuc) : undefined,
        rmse: averages.avgRmse ? parseFloat(averages.avgRmse) : undefined,
        mae: averages.avgMae ? parseFloat(averages.avgMae) : undefined,
      },
      latest,
    };
  }

  async getMetricsTrend(
    modelId: string,
    metricName: string,
    versionId?: string,
    limit = 20
  ): Promise<Array<{ date: Date; value: number }>> {
    const where: WhereOptions = { modelId };
    if (versionId) {
      where.versionId = versionId;
    }

    // Validate metric name to prevent SQL injection
    const validMetrics = ['accuracy', 'precision', 'recall', 'f1Score', 'auc', 'rmse', 'mae'];
    if (!validMetrics.includes(metricName)) {
      throw new Error(`Invalid metric name: ${metricName}`);
    }

    const metrics = await ModelMetrics.findAll({
      where: {
        ...where,
        [metricName]: { [Op.ne]: null },
      },
      attributes: ['evaluationDate', metricName],
      order: [['evaluationDate', 'ASC']],
      limit,
      raw: true,
    });

    return metrics.map((metric: any) => ({
      date: metric.evaluationDate,
      value: parseFloat(metric[metricName]),
    }));
  }

  async compareVersionMetrics(
    versionIds: string[]
  ): Promise<Record<string, ModelMetrics | null>> {
    const results: Record<string, ModelMetrics | null> = {};

    for (const versionId of versionIds) {
      results[versionId] = await this.findLatestByVersionId(versionId);
    }

    return results;
  }
}

export default new ModelMetricsRepository();