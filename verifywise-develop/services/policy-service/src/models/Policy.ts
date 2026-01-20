import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { PolicyAttributes, PolicyStatus, PolicyCategory } from '../types/policy';

interface PolicyCreationAttributes extends Optional<PolicyAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class Policy extends Model<PolicyAttributes, PolicyCreationAttributes> implements PolicyAttributes {
  public id!: string;
  public title!: string;
  public description!: string;
  public content!: string;
  public version!: string;
  public status!: PolicyStatus;
  public category!: PolicyCategory;
  public ownerId!: string;
  public approvedBy?: string;
  public approvedAt?: Date;
  public effectiveDate?: Date;
  public expiryDate?: Date;
  public tags?: string[];
  public metadata?: Record<string, any>;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Policy.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    version: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: '1.0.0',
    },
    status: {
      type: DataTypes.ENUM(...Object.values(PolicyStatus)),
      allowNull: false,
      defaultValue: PolicyStatus.DRAFT,
    },
    category: {
      type: DataTypes.ENUM(...Object.values(PolicyCategory)),
      allowNull: false,
    },
    ownerId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    approvedBy: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    effectiveDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    expiryDate: {
      type: DataTypes.DATE,
      allowNull: true,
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
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'policies',
    timestamps: true,
    indexes: [
      {
        fields: ['status'],
      },
      {
        fields: ['category'],
      },
      {
        fields: ['ownerId'],
      },
      {
        fields: ['effectiveDate'],
      },
      {
        fields: ['createdAt'],
      },
    ],
  }
);

export default Policy;
