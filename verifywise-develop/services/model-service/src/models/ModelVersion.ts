import { DataTypes, Model as SequelizeModel } from 'sequelize';
import { sequelize } from '../config/database';
import { ModelVersionAttributes, ModelVersionCreationAttributes, DeploymentStatus } from '../types/model';

export class ModelVersion extends SequelizeModel<ModelVersionAttributes, ModelVersionCreationAttributes> implements ModelVersionAttributes {
  public id!: string;
  public modelId!: string;
  public version!: string;
  public changes?: string;
  public performanceMetrics?: Record<string, number>;
  public deploymentStatus!: DeploymentStatus;
  public artifactPath?: string;
  public modelSize?: number;
  public trainingDuration?: number;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ModelVersion.init(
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
    version: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: true,
        len: [1, 50],
      },
    },
    changes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    performanceMetrics: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {},
    },
    deploymentStatus: {
      type: DataTypes.ENUM(...Object.values(DeploymentStatus)),
      allowNull: false,
      defaultValue: DeploymentStatus.PENDING,
    },
    artifactPath: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    modelSize: {
      type: DataTypes.BIGINT,
      allowNull: true,
      validate: {
        min: 0,
      },
    },
    trainingDuration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
      },
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {},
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
    modelName: 'ModelVersion',
    tableName: 'model_versions',
    timestamps: true,
    indexes: [
      {
        fields: ['modelId'],
      },
      {
        fields: ['version'],
      },
      {
        fields: ['deploymentStatus'],
      },
      {
        fields: ['createdAt'],
      },
      {
        unique: true,
        fields: ['modelId', 'version'],
      },
    ],
  }
);

export default ModelVersion;