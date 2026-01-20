import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database';

interface UserRoleAttributes {
  userId: string;
  roleId: string;
  assignedAt?: Date;
}

class UserRole extends Model<UserRoleAttributes> implements UserRoleAttributes {
  public userId!: string;
  public roleId!: string;
  public readonly assignedAt!: Date;
}

UserRole.init(
  {
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      primaryKey: true,
      references: {
        model: 'users',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    roleId: {
      type: DataTypes.UUID,
      allowNull: false,
      primaryKey: true,
      references: {
        model: 'roles',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    assignedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'user_roles',
    timestamps: false,
  }
);

export default UserRole;
