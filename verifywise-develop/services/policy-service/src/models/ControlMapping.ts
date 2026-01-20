import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { ControlMappingAttributes, ComplianceFramework } from '../types/policy';

interface ControlMappingCreationAttributes extends Optional<ControlMappingAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class ControlMapping extends Model<ControlMappingAttributes, ControlMappingCreationAttributes> implements ControlMappingAttributes {
  public id!: string;
  public policyId!: string;
  public frameworkId!: string;
  public frameworkCode!: ComplianceFramework;
  public controls!: string[];
  public requirements!: string[];
  public mappingDetails?: Record<string, any>;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ControlMapping.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    policyId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'policies',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    frameworkId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'compliance_frameworks',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    frameworkCode: {
      type: DataTypes.ENUM(...Object.values(ComplianceFramework)),
      allowNull: false,
    },
    controls: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
    },
    requirements: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
    },
    mappingDetails: {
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
    tableName: 'control_mappings',
    timestamps: true,
    indexes: [
      {
        fields: ['policyId'],
      },
      {
        fields: ['frameworkId'],
      },
      {
        fields: ['frameworkCode'],
      },
      {
        unique: true,
        fields: ['policyId', 'frameworkId'],
      },
    ],
  }
);

export default ControlMapping;
