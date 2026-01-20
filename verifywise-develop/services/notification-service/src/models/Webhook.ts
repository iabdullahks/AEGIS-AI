import { DataTypes, Model, Optional } from 'sequelize';
import { getDatabase } from '../config/database';

export enum WebhookStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  FAILED = 'failed',
}

export enum WebhookMethod {
  GET = 'GET',
  POST = 'POST',
  PUT = 'PUT',
  PATCH = 'PATCH',
  DELETE = 'DELETE',
}

export interface WebhookAttributes {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  url: string;
  method: WebhookMethod;
  headers?: Record<string, string>;
  events: string[];
  status: WebhookStatus;
  secret?: string;
  retryConfig?: {
    maxRetries: number;
    retryDelay: number;
    backoffMultiplier: number;
  };
  lastTriggeredAt?: Date;
  lastSuccessAt?: Date;
  lastFailureAt?: Date;
  failureCount: number;
  successCount: number;
  metadata?: Record<string, any>;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WebhookCreationAttributes
  extends Optional<
    WebhookAttributes,
    'id' | 'status' | 'failureCount' | 'successCount' | 'createdAt' | 'updatedAt'
  > {}

export class Webhook
  extends Model<WebhookAttributes, WebhookCreationAttributes>
  implements WebhookAttributes
{
  public id!: string;
  public organizationId!: string;
  public name!: string;
  public description?: string;
  public url!: string;
  public method!: WebhookMethod;
  public headers?: Record<string, string>;
  public events!: string[];
  public status!: WebhookStatus;
  public secret?: string;
  public retryConfig?: {
    maxRetries: number;
    retryDelay: number;
    backoffMultiplier: number;
  };
  public lastTriggeredAt?: Date;
  public lastSuccessAt?: Date;
  public lastFailureAt?: Date;
  public failureCount!: number;
  public successCount!: number;
  public metadata?: Record<string, any>;
  public createdBy!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initWebhookModel = () => {
  const sequelize = getDatabase();

  Webhook.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        comment: 'Reference to organization',
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      url: {
        type: DataTypes.STRING(2048),
        allowNull: false,
        validate: {
          isUrl: true,
        },
      },
      method: {
        type: DataTypes.ENUM(...Object.values(WebhookMethod)),
        allowNull: false,
        defaultValue: WebhookMethod.POST,
      },
      headers: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
      },
      events: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: false,
        defaultValue: [],
        comment: 'Array of event types this webhook subscribes to',
      },
      status: {
        type: DataTypes.ENUM(...Object.values(WebhookStatus)),
        allowNull: false,
        defaultValue: WebhookStatus.ACTIVE,
      },
      secret: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Secret for webhook signature verification',
      },
      retryConfig: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
        },
      },
      lastTriggeredAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      lastSuccessAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      lastFailureAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      failureCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      successCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: false,
        comment: 'Reference to user ID who created the webhook',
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
      tableName: 'webhooks',
      timestamps: true,
      indexes: [
        { fields: ['organizationId'] },
        { fields: ['status'] },
        { fields: ['events'], using: 'gin' },
        { fields: ['createdBy'] },
      ],
    }
  );

  return Webhook;
};
