import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { ComplianceRecord as IComplianceRecord, ComplianceFramework, CEMarkingStatus } from '../types/project';

interface ComplianceRecordCreationAttributes extends Optional<IComplianceRecord, 'id' | 'createdAt' | 'updatedAt'> {}

export class ComplianceRecordModel extends Model<IComplianceRecord, ComplianceRecordCreationAttributes> implements IComplianceRecord {
  public id!: string;
  public projectId!: string;
  public framework!: ComplianceFramework;
  public ceMarkingStatus?: CEMarkingStatus;
  public ceMarkingNumber?: string;
  public ceMarkingDate?: Date;
  public documentationUrl?: string;
  public notes?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ComplianceRecordModel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    projectId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'projects',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    framework: {
      type: DataTypes.ENUM(...Object.values(ComplianceFramework)),
      allowNull: false,
    },
    ceMarkingStatus: {
      type: DataTypes.ENUM(...Object.values(CEMarkingStatus)),
      allowNull: true,
    },
    ceMarkingNumber: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    ceMarkingDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    documentationUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    notes: {
      type: DataTypes.TEXT,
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
    tableName: 'compliance_records',
    timestamps: true,
  }
);
