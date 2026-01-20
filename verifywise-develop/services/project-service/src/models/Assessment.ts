import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { Assessment as IAssessment, AssessmentStatus, ComplianceFramework, AssessmentQuestion } from '../types/project';

interface AssessmentCreationAttributes extends Optional<IAssessment, 'id' | 'createdAt' | 'updatedAt'> {}

export class AssessmentModel extends Model<IAssessment, AssessmentCreationAttributes> implements IAssessment {
  public id!: string;
  public projectId!: string;
  public framework!: ComplianceFramework;
  public status!: AssessmentStatus;
  public completionPercentage!: number;
  public questions!: AssessmentQuestion[];
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

AssessmentModel.init(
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
    status: {
      type: DataTypes.ENUM(...Object.values(AssessmentStatus)),
      allowNull: false,
      defaultValue: AssessmentStatus.NOT_STARTED,
    },
    completionPercentage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
        max: 100,
      },
    },
    questions: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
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
    tableName: 'assessments',
    timestamps: true,
  }
);
