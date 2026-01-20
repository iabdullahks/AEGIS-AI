import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import {
  RiskCategory,
  RiskSeverity,
  RiskLikelihood,
  RiskStatus,
  Risk as RiskInterface
} from '../types/risk';

interface RiskCreationAttributes extends Optional<RiskInterface, 'id' | 'createdAt' | 'updatedAt'> {}

export class Risk extends Model<RiskInterface, RiskCreationAttributes> implements RiskInterface {
  public id!: string;
  public title!: string;
  public description!: string;
  public category!: RiskCategory;
  public severity!: RiskSeverity;
  public likelihood!: RiskLikelihood;
  public riskScore!: number;
  public status!: RiskStatus;
  public ownerId!: string;
  public relatedEntityType!: 'project' | 'model' | 'vendor';
  public relatedEntityId!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Risk.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    category: {
      type: DataTypes.ENUM(...Object.values(RiskCategory)),
      allowNull: false
    },
    severity: {
      type: DataTypes.ENUM(...Object.values(RiskSeverity)),
      allowNull: false
    },
    likelihood: {
      type: DataTypes.ENUM(...Object.values(RiskLikelihood)),
      allowNull: false
    },
    riskScore: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0
    },
    status: {
      type: DataTypes.ENUM(...Object.values(RiskStatus)),
      allowNull: false,
      defaultValue: RiskStatus.IDENTIFIED
    },
    ownerId: {
      type: DataTypes.UUID,
      allowNull: false
    },
    relatedEntityType: {
      type: DataTypes.ENUM('project', 'model', 'vendor'),
      allowNull: false
    },
    relatedEntityId: {
      type: DataTypes.UUID,
      allowNull: false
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
    tableName: 'risks',
    timestamps: true,
    indexes: [
      {
        fields: ['ownerId']
      },
      {
        fields: ['relatedEntityType', 'relatedEntityId']
      },
      {
        fields: ['status']
      },
      {
        fields: ['severity']
      }
    ]
  }
);
