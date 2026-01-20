import User from './User';
import Role from './Role';
import UserRole from './UserRole';
import Session from './Session';

// Define associations
User.belongsToMany(Role, {
  through: UserRole,
  foreignKey: 'userId',
  otherKey: 'roleId',
  as: 'roles',
});

Role.belongsToMany(User, {
  through: UserRole,
  foreignKey: 'roleId',
  otherKey: 'userId',
  as: 'users',
});

User.hasMany(Session, {
  foreignKey: 'userId',
  as: 'sessions',
});

Session.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
});

// Export models
export { User, Role, UserRole, Session };

// Export function to sync all models
export const syncModels = async (force = false): Promise<void> => {
  await User.sync({ force });
  await Role.sync({ force });
  await UserRole.sync({ force });
  await Session.sync({ force });
};
