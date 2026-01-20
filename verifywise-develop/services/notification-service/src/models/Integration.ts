import { DataTypes, Model, Optional } from 'sequelize';
import { getDatabase } from '../config/database';

export enum IntegrationType {
  EMAIL = 'email',
  SLACK = 'slack',
  WEBHOOK = 'webhook',
  CUSTOM = 'custom',
}

export enum IntegrationStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  ERROR = 'error',
  PENDING = 'pending',
}

export interface IntegrationAttributes {
  id: string;
  organizationId: string;
  type: IntegrationType;
  name: string;
  description?: string;
  config: Record<string, any>;
  credentials?: Record<string, any>;
  status: IntegrationStatus;
  lastSyncAt?: Date;
  errorMessage?: string;
  metadata?: Record<string, any>;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IntegrationCreationAttributes
  extends Optional<
    IntegrationAttributes,
    'id' | 'status' | 'createdAt' | 'updatedAt'
  > {}

export class Integration
  extends Model<IntegrationAttributes, IntegrationCreationAttributes>
  implements IntegrationAttributes
{
  public id!: string;
  public organizationId!: string;
  public type!: IntegrationType;
  public name!: string;
  public description?: string;
  public config!: Record<string, any>;
  public credentials?: Record<string, any>;
  public status!: IntegrationStatus;
  public lastSyncAt?: Date;
  public errorMessage?: string;
  public metadata?: Record<string, any>;
  public createdBy!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initIntegrationModel = () => {
  const sequelize = getDatabase();

  Integration.init(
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
      type: {
        type: DataTypes.ENUM(...Object.values(IntegrationType)),
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      config: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
        comment: 'Integration configuration (non-sensitive)',
      },
      credentials: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Encrypted credentials (sensitive data)',
      },
      status: {
        type: DataTypes.ENUM(...Object.values(IntegrationStatus)),
        allowNull: false,
        defaultValue: IntegrationStatus.PENDING,
      },
      lastSyncAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: false,
        comment: 'Reference to user ID who created the integration',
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
      tableName: 'integrations',
      timestamps: true,
      indexes: [
        { fields: ['organizationId'] },
        { fields: ['type'] },
        { fields: ['status'] },
        { fields: ['createdBy'] },
      ],
    }
  );

  return Integration;
};
