import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import { DashboardType, DashboardWidget, DashboardLayout } from '../types/reporting';

export interface DashboardConfigAttributes {
  id: string;
  name: string;
  description?: string;
  type: DashboardType;
  userId?: string; // For custom dashboards
  roleId?: string; // For role-based dashboards
  widgets: DashboardWidget[];
  layout: DashboardLayout;
  isDefault: boolean;
  isActive: boolean;
  refreshInterval: number; // in seconds
  permissions: string[]; // Required permissions to view
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardConfigCreationAttributes extends Optional<DashboardConfigAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class DashboardConfig extends Model<DashboardConfigAttributes, DashboardConfigCreationAttributes> implements DashboardConfigAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public type!: DashboardType;
  public userId?: string;
  public roleId?: string;
  public widgets!: DashboardWidget[];
  public layout!: DashboardLayout;
  public isDefault!: boolean;
  public isActive!: boolean;
  public refreshInterval!: number;
  public permissions!: string[];
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

DashboardConfig.init(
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
      type: DataTypes.ENUM(...Object.values(DashboardType)),
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    roleId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    widgets: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    layout: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {
        columns: 12,
        rows: 10,
        gridSize: 20,
      },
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
    refreshInterval: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 300, // 5 minutes
    },
    permissions: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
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
    tableName: 'dashboard_configs',
    timestamps: true,
    indexes: [
      {
        fields: ['type'],
      },
      {
        fields: ['userId'],
      },
      {
        fields: ['roleId'],
      },
      {
        fields: ['isDefault'],
      },
      {
        fields: ['isActive'],
      },
    ],
  }
);

export default DashboardConfig;