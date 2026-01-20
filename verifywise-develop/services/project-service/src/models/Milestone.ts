import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { Milestone as IMilestone, MilestoneStatus } from '../types/project';

interface MilestoneCreationAttributes extends Optional<IMilestone, 'id' | 'createdAt' | 'updatedAt'> {}

export class MilestoneModel extends Model<IMilestone, MilestoneCreationAttributes> implements IMilestone {
  public id!: string;
  public projectId!: string;
  public name!: string;
  public description?: string;
  public dueDate!: Date;
  public status!: MilestoneStatus;
  public completionPercentage!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

MilestoneModel.init(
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
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dueDate: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM(...Object.values(MilestoneStatus)),
      allowNull: false,
      defaultValue: MilestoneStatus.UPCOMING,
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
    tableName: 'milestones',
    timestamps: true,
  }
);
