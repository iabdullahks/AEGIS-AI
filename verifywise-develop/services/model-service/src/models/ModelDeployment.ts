import { DataTypes, Model as SequelizeModel } from 'sequelize';
import { sequelize } from '../config/database';
import { ModelDeploymentAttributes, ModelDeploymentCreationAttributes, DeploymentStatus } from '../types/model';

export class ModelDeployment extends SequelizeModel<ModelDeploymentAttributes, ModelDeploymentCreationAttributes> implements ModelDeploymentAttributes {
  public id!: string;
  public modelId!: string;
  public versionId!: string;
  public environment!: string;
  public endpoint?: string;
  public status!: DeploymentStatus;
  public deployedAt?: Date;
  public undeployedAt?: Date;
  public replicas?: number;
  public resources?: {
    cpu?: string;
    memory?: string;
    gpu?: string;
  };
  public configuration?: Record<string, any>;
  public healthCheckUrl?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ModelDeployment.init(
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
      allowNull: false,
      references: {
        model: 'model_versions',
        key: 'id',
      },
      onDelete: 'CASCADE',
      validate: {
        isUUID: 4,
      },
    },
    environment: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: true,
        len: [1, 50],
        isIn: [['development', 'staging', 'production', 'testing']],
      },
    },
    endpoint: {
      type: DataTypes.STRING(500),
      allowNull: true,
      validate: {
        isUrl: true,
      },
    },
    status: {
      type: DataTypes.ENUM(...Object.values(DeploymentStatus)),
      allowNull: false,
      defaultValue: DeploymentStatus.PENDING,
    },
    deployedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    undeployedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    replicas: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 1,
      validate: {
        min: 0,
        max: 100,
      },
    },
    resources: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {},
    },
    configuration: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {},
    },
    healthCheckUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
      validate: {
        isUrl: true,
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
    modelName: 'ModelDeployment',
    tableName: 'model_deployments',
    timestamps: true,
    indexes: [
      {
        fields: ['modelId'],
      },
      {
        fields: ['versionId'],
      },
      {
        fields: ['environment'],
      },
      {
        fields: ['status'],
      },
      {
        fields: ['deployedAt'],
      },
      {
        fields: ['createdAt'],
      },
      {
        unique: true,
        fields: ['modelId', 'versionId', 'environment'],
      },
    ],
  }
);

export default ModelDeployment;