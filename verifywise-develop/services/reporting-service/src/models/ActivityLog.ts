import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import { ActivityAction } from '../types/reporting';

export interface ActivityLogAttributes {
  id: string;
  entityType: string; // 'project', 'risk', 'model', 'policy', etc.
  entityId: string;
  entityName?: string;
  action: ActivityAction;
  userId: string;
  userName?: string;
  userEmail?: string;
  description?: string;
  changes?: Record<string, any>; // Before/after values
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  correlationId?: string;
  timestamp: Date;
  createdAt: Date;
}

export interface ActivityLogCreationAttributes extends Optional<ActivityLogAttributes, 'id' | 'createdAt'> {}

export class ActivityLog extends Model<ActivityLogAttributes, ActivityLogCreationAttributes> implements ActivityLogAttributes {
  public id!: string;
  public entityType!: string;
  public entityId!: string;
  public entityName?: string;
  public action!: ActivityAction;
  public userId!: string;
  public userName?: string;
  public userEmail?: string;
  public description?: string;
  public changes?: Record<string, any>;
  public metadata?: Record<string, any>;
  public ipAddress?: string;
  public userAgent?: string;
  public sessionId?: string;
  public correlationId?: string;
  public timestamp!: Date;
  public readonly createdAt!: Date;
}

ActivityLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    entityType: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    entityId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    entityName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    action: {
      type: DataTypes.ENUM(...Object.values(ActivityAction)),
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    userName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    userEmail: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    changes: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    ipAddress: {
      type: DataTypes.INET,
      allowNull: true,
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    sessionId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    correlationId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'activity_logs',
    timestamps: false, // We use our own timestamp field
    indexes: [
      {
        fields: ['entityType'],
      },
      {
        fields: ['entityId'],
      },
      {
        fields: ['action'],
      },
      {
        fields: ['userId'],
      },
      {
        fields: ['timestamp'],
      },
      {
        fields: ['correlationId'],
      },
      {
        fields: ['entityType', 'entityId'],
      },
      {
        fields: ['timestamp', 'entityType'],
      },
    ],
  }
);

export default ActivityLog;