import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { ComplianceFrameworkAttributes, ComplianceFramework as ComplianceFrameworkEnum } from '../types/policy';

interface ComplianceFrameworkCreationAttributes extends Optional<ComplianceFrameworkAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class ComplianceFramework extends Model<ComplianceFrameworkAttributes, ComplianceFrameworkCreationAttributes> implements ComplianceFrameworkAttributes {
  public id!: string;
  public name!: string;
  public code!: ComplianceFrameworkEnum;
  public description!: string;
  public version!: string;
  public requirements!: Record<string, any>;
  public controls!: Record<string, any>;
  public isActive!: boolean;
  public metadata?: Record<string, any>;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ComplianceFramework.init(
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
    code: {
      type: DataTypes.ENUM(...Object.values(ComplianceFrameworkEnum)),
      allowNull: false,
      unique: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    version: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    requirements: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    controls: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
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
    tableName: 'compliance_frameworks',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['code'],
      },
      {
        fields: ['isActive'],
      },
    ],
  }
);

export default ComplianceFramework;
