import { DataTypes, Model, Optional } from 'sequelize';
import { getDatabase } from '../config/database';

export enum AutomationRuleStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  PAUSED = 'paused',
}

export enum TriggerType {
  EVENT = 'event',
  SCHEDULE = 'schedule',
  WEBHOOK = 'webhook',
}

export enum ActionType {
  SEND_EMAIL = 'send_email',
  SEND_SLACK = 'send_slack',
  TRIGGER_WEBHOOK = 'trigger_webhook',
  CREATE_NOTIFICATION = 'create_notification',
}

export enum ConditionOperator {
  EQUALS = 'equals',
  NOT_EQUALS = 'not_equals',
  CONTAINS = 'contains',
  NOT_CONTAINS = 'not_contains',
  GREATER_THAN = 'greater_than',
  LESS_THAN = 'less_than',
  IN = 'in',
  NOT_IN = 'not_in',
  EXISTS = 'exists',
  NOT_EXISTS = 'not_exists',
}

export interface Condition {
  field: string;
  operator: ConditionOperator;
  value: any;
  logicalOperator?: 'AND' | 'OR';
}

export interface Action {
  type: ActionType;
  config: Record<string, any>;
}

export interface AutomationRuleAttributes {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  triggerType: TriggerType;
  triggerConfig: Record<string, any>;
  conditions: Condition[];
  actions: Action[];
  status: AutomationRuleStatus;
  priority: number;
  executionCount: number;
  lastExecutedAt?: Date;
  lastSuccessAt?: Date;
  lastFailureAt?: Date;
  errorMessage?: string;
  metadata?: Record<string, any>;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AutomationRuleCreationAttributes
  extends Optional<
    AutomationRuleAttributes,
    'id' | 'status' | 'priority' | 'executionCount' | 'createdAt' | 'updatedAt'
  > {}

export class AutomationRule
  extends Model<AutomationRuleAttributes, AutomationRuleCreationAttributes>
  implements AutomationRuleAttributes
{
  public id!: string;
  public organizationId!: string;
  public name!: string;
  public description?: string;
  public triggerType!: TriggerType;
  public triggerConfig!: Record<string, any>;
  public conditions!: Condition[];
  public actions!: Action[];
  public status!: AutomationRuleStatus;
  public priority!: number;
  public executionCount!: number;
  public lastExecutedAt?: Date;
  public lastSuccessAt?: Date;
  public lastFailureAt?: Date;
  public errorMessage?: string;
  public metadata?: Record<string, any>;
  public createdBy!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initAutomationRuleModel = () => {
  const sequelize = getDatabase();

  AutomationRule.init(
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
      triggerType: {
        type: DataTypes.ENUM(...Object.values(TriggerType)),
        allowNull: false,
      },
      triggerConfig: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
        comment: 'Configuration for the trigger (e.g., event name, schedule cron)',
      },
      conditions: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
        comment: 'Array of conditions that must be met for the rule to execute',
      },
      actions: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
        comment: 'Array of actions to execute when conditions are met',
      },
      status: {
        type: DataTypes.ENUM(...Object.values(AutomationRuleStatus)),
        allowNull: false,
        defaultValue: AutomationRuleStatus.ACTIVE,
      },
      priority: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Higher priority rules execute first',
      },
      executionCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      lastExecutedAt: {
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
        comment: 'Reference to user ID who created the rule',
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
      tableName: 'automation_rules',
      timestamps: true,
      indexes: [
        { fields: ['organizationId'] },
        { fields: ['status'] },
        { fields: ['triggerType'] },
        { fields: ['priority'] },
        { fields: ['createdBy'] },
      ],
    }
  );

  return AutomationRule;
};
