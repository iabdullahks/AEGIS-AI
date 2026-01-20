import { DataTypes, Model as SequelizeModel } from 'sequelize';
import { sequelize } from '../config/database';
import { ModelAttributes, ModelCreationAttributes, ModelType, ModelStatus } from '../types/model';

export class Model extends SequelizeModel<ModelAttributes, ModelCreationAttributes> implements ModelAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public type!: ModelType;
  public framework!: string;
  public version!: string;
  public status!: ModelStatus;
  public ownerId!: string;
  public projectId?: string;
  public trainingData?: string;
  public parameters!: Record<string, any>;
  public tags?: string[];
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Model.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: true,
        len: [1, 255],
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM(...Object.values(ModelType)),
      allowNull: false,
    },
    framework: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: true,
        len: [1, 100],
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
    status: {
      type: DataTypes.ENUM(...Object.values(ModelStatus)),
      allowNull: false,
      defaultValue: ModelStatus.DRAFT,
    },
    ownerId: {
      type: DataTypes.UUID,
      allowNull: false,
      validate: {
        isUUID: 4,
      },
    },
    projectId: {
      type: DataTypes.UUID,
      allowNull: true,
      validate: {
        isUUID: 4,
      },
    },
    trainingData: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    parameters: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
      defaultValue: [],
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
    modelName: 'Model',
    tableName: 'models',
    timestamps: true,
    indexes: [
      {
        fields: ['ownerId'],
      },
      {
        fields: ['projectId'],
      },
      {
        fields: ['status'],
      },
      {
        fields: ['type'],
      },
      {
        fields: ['name'],
      },
      {
        fields: ['createdAt'],
      },
    ],
  }
);

export default Model;