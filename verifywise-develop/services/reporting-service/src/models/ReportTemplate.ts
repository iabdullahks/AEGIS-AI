import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import { ReportType, ReportFormat } from '../types/reporting';

export interface ReportTemplateAttributes {
  id: string;
  name: string;
  description?: string;
  type: ReportType;
  format: ReportFormat;
  template: string; // Template content (HTML, JSON, etc.)
  variables: string[]; // Available template variables
  isDefault: boolean;
  isActive: boolean;
  version: string;
  createdBy: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReportTemplateCreationAttributes extends Optional<ReportTemplateAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class ReportTemplate extends Model<ReportTemplateAttributes, ReportTemplateCreationAttributes> implements ReportTemplateAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public type!: ReportType;
  public format!: ReportFormat;
  public template!: string;
  public variables!: string[];
  public isDefault!: boolean;
  public isActive!: boolean;
  public version!: string;
  public createdBy!: string;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ReportTemplate.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM(...Object.values(ReportType)),
      allowNull: false,
    },
    format: {
      type: DataTypes.ENUM(...Object.values(ReportFormat)),
      allowNull: false,
    },
    template: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    variables: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
    },
    isDefault: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    version: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '1.0.0',
    },
    createdBy: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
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
    tableName: 'report_templates',
    timestamps: true,
    indexes: [
      {
        fields: ['type'],
      },
      {
        fields: ['format'],
      },
      {
        fields: ['isDefault'],
      },
      {
        fields: ['isActive'],
      },
      {
        unique: true,
        fields: ['name', 'version'],
      },
    ],
  }
);

export default ReportTemplate;