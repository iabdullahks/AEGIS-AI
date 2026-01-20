import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { PolicyVersionAttributes } from '../types/policy';

interface PolicyVersionCreationAttributes extends Optional<PolicyVersionAttributes, 'id' | 'createdAt'> {}

export class PolicyVersion extends Model<PolicyVersionAttributes, PolicyVersionCreationAttributes> implements PolicyVersionAttributes {
  public id!: string;
  public policyId!: string;
  public version!: string;
  public content!: string;
  public changes!: string;
  public createdBy!: string;

  public readonly createdAt!: Date;
}

PolicyVersion.init(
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
    version: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    changes: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    createdBy: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'policy_versions',
    timestamps: false,
    indexes: [
      {
        fields: ['policyId'],
      },
      {
        fields: ['version'],
      },
      {
        fields: ['createdAt'],
      },
      {
        unique: true,
        fields: ['policyId', 'version'],
      },
    ],
  }
);

export default PolicyVersion;
