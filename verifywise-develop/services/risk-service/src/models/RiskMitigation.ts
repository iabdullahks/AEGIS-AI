import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import {
  MitigationStatus,
  RiskMitigation as RiskMitigationInterface
} from '../types/risk';

interface RiskMitigationCreationAttributes extends Optional<RiskMitigationInterface, 'id' | 'createdAt' | 'updatedAt'> {}

export class RiskMitigation extends Model<RiskMitigationInterface, RiskMitigationCreationAttributes> implements RiskMitigationInterface {
  public id!: string;
  public riskId!: string;
  public strategy!: string;
  public status!: MitigationStatus;
  public implementationDate?: Date;
  public effectiveness!: number;
  public assignedTo?: string;
  public notes?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

RiskMitigation.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    riskId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'risks',
        key: 'id'
      },
      onDelete: 'CASCADE'
    },
    strategy: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM(...Object.values(MitigationStatus)),
      allowNull: false,
      defaultValue: MitigationStatus.PLANNED
    },
    implementationDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    effectiveness: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
        max: 100
      }
    },
    assignedTo: {
      type: DataTypes.UUID,
      allowNull: true
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'risk_mitigations',
    timestamps: true,
    indexes: [
      {
        fields: ['riskId']
      },
      {
        fields: ['status']
      },
      {
        fields: ['assignedTo']
      }
    ]
  }
);
