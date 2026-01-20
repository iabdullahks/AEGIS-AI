import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { PolicyTemplateAttributes, PolicyCategory, ComplianceFramework } from '../types/policy';

interface PolicyTemplateCreationAttributes extends Optional<PolicyTemplateAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class PolicyTemplate extends Model<PolicyTemplateAttributes, PolicyTemplateCreationAttributes> implements PolicyTemplateAttributes {
  public id!: string;
  public name!: string;
  public description!: string;
  public category!: PolicyCategory;
  public framework!: ComplianceFramework;
  public content!: string;
  public variables!: string[];
  public tags?: string[];
  public isActive!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

PolicyTemplate.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    category: {
      type: DataTypes.ENUM(...Object.values(PolicyCategory)),
      allowNull: false,
    },
    framework: {
      type: DataTypes.ENUM(...Object.values(ComplianceFramework)),
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    variables: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
      defaultValue: [],
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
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
    tableName: 'policy_templates',
    timestamps: true,
    indexes: [
      {
        fields: ['category'],
      },
      {
        fields: ['framework'],
      },
      {
        fields: ['isActive'],
      },
    ],
  }
);

export default PolicyTemplate;
