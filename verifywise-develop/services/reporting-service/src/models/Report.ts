import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import { ReportType, ReportFormat, ReportStatus, ReportParameters } from '../types/reporting';

export interface ReportAttributes {
  id: string;
  title: string;
  description?: string;
  type: ReportType;
  format: ReportFormat;
  status: ReportStatus;
  parameters: ReportParameters;
  templateId?: string;
  generatedBy: string;
  generatedAt: Date;
  completedAt?: Date;
  downloadUrl?: string;
  filePath?: string;
  fileSize?: number;
  errorMessage?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReportCreationAttributes extends Optional<ReportAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class Report extends Model<ReportAttributes, ReportCreationAttributes> implements ReportAttributes {
  public id!: string;
  public title!: string;
  public description?: string;
  public type!: ReportType;
  public format!: ReportFormat;
  public status!: ReportStatus;
  public parameters!: ReportParameters;
  public templateId?: string;
  public generatedBy!: string;
  public generatedAt!: Date;
  public completedAt?: Date;
  public downloadUrl?: string;
  public filePath?: string;
  public fileSize?: number;
  public errorMessage?: string;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Report.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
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
    status: {
      type: DataTypes.ENUM(...Object.values(ReportStatus)),
      allowNull: false,
      defaultValue: ReportStatus.PENDING,
    },
    parameters: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    templateId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    generatedBy: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    generatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    downloadUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    filePath: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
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
    tableName: 'reports',
    timestamps: true,
    indexes: [
      {
        fields: ['generatedBy'],
      },
      {
        fields: ['type'],
      },
      {
        fields: ['status'],
      },
      {
        fields: ['generatedAt'],
      },
    ],
  }
);

export default Report;