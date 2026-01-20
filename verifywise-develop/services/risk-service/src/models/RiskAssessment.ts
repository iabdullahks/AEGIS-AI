import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import {
  RiskSeverity,
  RiskLikelihood,
  RiskAssessment as RiskAssessmentInterface
} from '../types/risk';

interface RiskAssessmentCreationAttributes extends Optional<RiskAssessmentInterface, 'id' | 'createdAt' | 'updatedAt'> {}

export class RiskAssessment extends Model<RiskAssessmentInterface, RiskAssessmentCreationAttributes> implements RiskAssessmentInterface {
  public id!: string;
  public riskId!: string;
  public assessedBy!: string;
  public assessmentDate!: Date;
  public severityRating!: RiskSeverity;
  public likelihoodRating!: RiskLikelihood;
  public impactAnalysis!: string;
  public recommendations?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

RiskAssessment.init(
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
    assessedBy: {
      type: DataTypes.UUID,
      allowNull: false
    },
    assessmentDate: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    severityRating: {
      type: DataTypes.ENUM(...Object.values(RiskSeverity)),
      allowNull: false
    },
    likelihoodRating: {
      type: DataTypes.ENUM(...Object.values(RiskLikelihood)),
      allowNull: false
    },
    impactAnalysis: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    recommendations: {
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
    tableName: 'risk_assessments',
    timestamps: true,
    indexes: [
      {
        fields: ['riskId']
      },
      {
        fields: ['assessedBy']
      },
      {
        fields: ['assessmentDate']
      }
    ]
  }
);
