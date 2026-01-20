import { DataTypes, Model, Optional } from 'sequelize';
import { getDatabase } from '../config/database';

export enum NotificationType {
  EMAIL = 'email',
  SLACK = 'slack',
  WEBHOOK = 'webhook',
  IN_APP = 'in_app',
}

export enum NotificationStatus {
  PENDING = 'pending',
  SENT = 'sent',
  FAILED = 'failed',
  RETRYING = 'retrying',
}

export enum NotificationPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent',
}

export interface NotificationAttributes {
  id: string;
  recipientId: string;
  recipientEmail?: string;
  recipientSlackId?: string;
  type: NotificationType;
  channel: string;
  subject: string;
  content: string;
  htmlContent?: string;
  status: NotificationStatus;
  priority: NotificationPriority;
  metadata?: Record<string, any>;
  errorMessage?: string;
  retryCount: number;
  maxRetries: number;
  sentAt?: Date;
  readAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface NotificationCreationAttributes
  extends Optional<
    NotificationAttributes,
    'id' | 'status' | 'priority' | 'retryCount' | 'maxRetries' | 'createdAt' | 'updatedAt'
  > {}

export class Notification
  extends Model<NotificationAttributes, NotificationCreationAttributes>
  implements NotificationAttributes
{
  public id!: string;
  public recipientId!: string;
  public recipientEmail?: string;
  public recipientSlackId?: string;
  public type!: NotificationType;
  public channel!: string;
  public subject!: string;
  public content!: string;
  public htmlContent?: string;
  public status!: NotificationStatus;
  public priority!: NotificationPriority;
  public metadata?: Record<string, any>;
  public errorMessage?: string;
  public retryCount!: number;
  public maxRetries!: number;
  public sentAt?: Date;
  public readAt?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initNotificationModel = () => {
  const sequelize = getDatabase();

  Notification.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      recipientId: {
        type: DataTypes.UUID,
        allowNull: false,
        comment: 'Reference to user ID in Auth Service',
      },
      recipientEmail: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      recipientSlackId: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      type: {
        type: DataTypes.ENUM(...Object.values(NotificationType)),
        allowNull: false,
      },
      channel: {
        type: DataTypes.STRING(100),
        allowNull: false,
        comment: 'Specific channel (e.g., email address, Slack channel)',
      },
      subject: {
        type: DataTypes.STRING(500),
        allowNull: false,
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      htmlContent: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(NotificationStatus)),
        allowNull: false,
        defaultValue: NotificationStatus.PENDING,
      },
      priority: {
        type: DataTypes.ENUM(...Object.values(NotificationPriority)),
        allowNull: false,
        defaultValue: NotificationPriority.NORMAL,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
      },
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      retryCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      maxRetries: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 3,
      },
      sentAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      readAt: {
        type: DataTypes.DATE,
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
      tableName: 'notifications',
      timestamps: true,
      indexes: [
        { fields: ['recipientId'] },
        { fields: ['status'] },
        { fields: ['type'] },
        { fields: ['createdAt'] },
        { fields: ['sentAt'] },
      ],
    }
  );

  return Notification;
};
