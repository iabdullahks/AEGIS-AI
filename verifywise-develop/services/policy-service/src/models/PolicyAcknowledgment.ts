import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { PolicyAcknowledgmentAttributes } from '../types/policy';

interface PolicyAcknowledgmentCreationAttributes extends Optional<PolicyAcknowledgmentAttributes, 'id' | 'createdAt'> {}

export class PolicyAcknowledgment extends Model<PolicyAcknowledgmentAttributes, PolicyAcknowledgmentCreationAttributes> implements PolicyAcknowledgmentAttributes {
  public id!: string;
  public policyId!: string;
  public userId!: string;
  public acknowledgedAt!: Date;
  public version!: string;
  public ipAddress?: string;
  public userAgent?: string;

  public readonly createdAt!: Date;
}

PolicyAcknowledgment.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    policyId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'policies',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    acknowledgedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    version: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    ipAddress: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'policy_acknowledgments',
    timestamps: false,
    indexes: [
      {
        fields: ['policyId'],
      },
      {
        fields: ['userId'],
      },
      {
        fields: ['acknowledgedAt'],
      },
      {
        unique: true,
        fields: ['policyId', 'userId', 'version'],
      },
    ],
  }
);

export default PolicyAcknowledgment;
