import { DataTypes, Model as SequelizeModel } from 'sequelize';
import { sequelize } from '../config/database';
import { ModelMetricsAttributes, ModelMetricsCreationAttributes } from '../types/model';

export class ModelMetrics extends SequelizeModel<ModelMetricsAttributes, ModelMetricsCreationAttributes> implements ModelMetricsAttributes {
  public id!: string;
  public modelId!: string;
  public versionId?: string;
  public accuracy?: number;
  public precision?: number;
  public recall?: number;
  public f1Score?: number;
  public auc?: number;
  public rmse?: number;
  public mae?: number;
  public customMetrics?: Record<string, number>;
  public evaluationDate!: Date;
  public evaluationContext?: string;
  public datasetSize?: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ModelMetrics.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    modelId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'models',
        key: 'id',
      },
      onDelete: 'CASCADE',
      validate: {
        isUUID: 4,
      },
    },
    versionId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'model_versions',
        key: 'id',
      },
      onDelete: 'CASCADE',
      validate: {
        isUUID: 4,
      },
    },
    accuracy: {
      type: DataTypes.DECIMAL(5, 4),
      allowNull: true,
      validate: {
        min: 0,
        max: 1,
      },
    },
    precision: {
      type: DataTypes.DECIMAL(5, 4),
      allowNull: true,
      validate: {
        min: 0,
        max: 1,
      },
    },
    recall: {
      type: DataTypes.DECIMAL(5, 4),
      allowNull: true,
      validate: {
        min: 0,
        max: 1,
      },
    },
    f1Score: {
      type: DataTypes.DECIMAL(5, 4),
      allowNull: true,
      validate: {
        min: 0,
        max: 1,
      },
    },
    auc: {
      type: DataTypes.DECIMAL(5, 4),
      allowNull: true,
      validate: {
        min: 0,
        max: 1,
      },
    },
    rmse: {
      type: DataTypes.DECIMAL(10, 6),
      allowNull: true,
      validate: {
        min: 0,
      },
    },
    mae: {
      type: DataTypes.DECIMAL(10, 6),
      allowNull: true,
      validate: {
        min: 0,
      },
    },
    customMetrics: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {},
    },
    evaluationDate: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    evaluationContext: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    datasetSize: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
      },
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'ModelMetrics',
    tableName: 'model_metrics',
    timestamps: true,
    indexes: [
      {
        fields: ['modelId'],
      },
      {
        fields: ['versionId'],
      },
      {
        fields: ['evaluationDate'],
      },
      {
        fields: ['evaluationContext'],
      },
      {
        fields: ['createdAt'],
      },
    ],
  }
);

export default ModelMetrics;