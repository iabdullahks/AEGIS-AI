import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { Project as IProject, ProjectStatus, ComplianceFramework } from '../types/project';

interface ProjectCreationAttributes extends Optional<IProject, 'id' | 'createdAt' | 'updatedAt'> {}

export class ProjectModel extends Model<IProject, ProjectCreationAttributes> implements IProject {
  public id!: string;
  public name!: string;
  public description?: string;
  public status!: ProjectStatus;
  public ownerId!: string;
  public teamMembers!: string[];
  public startDate!: Date;
  public endDate?: Date;
  public complianceFrameworks!: ComplianceFramework[];
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

ProjectModel.init(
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
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(...Object.values(ProjectStatus)),
      allowNull: false,
      defaultValue: ProjectStatus.DRAFT,
    },
    ownerId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    teamMembers: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    startDate: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    endDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    complianceFrameworks: {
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
    tableName: 'projects',
    timestamps: true,
  }
);
