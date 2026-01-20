import { User, Role, UserRole } from '../models';
import { UserStatus, EventTypes, UserUpdatedPayload, UserDeletedPayload, RoleAssignedPayload } from '../types';
import { logger } from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';

export class UserService {
  /**
   * Get all users
   */
  async getAllUsers(filters?: { status?: UserStatus }): Promise<User[]> {
    try {
      const where: any = {};
      if (filters?.status) {
        where.status = filters.status;
      }

      const users = await User.findAll({
        where,
        include: [{ model: Role, as: 'roles' }],
        order: [['createdAt', 'DESC']],
      });

      return users;
    } catch (error) {
      logger.error('Get all users error:', error);
      throw error;
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      const user = await User.findByPk(userId, {
        include: [{ model: Role, as: 'roles' }],
      });

      return user;
    } catch (error) {
      logger.error('Get user by ID error:', error);
      throw error;
    }
  }

  /**
   * Update user
   */
  async updateUser(
    userId: string,
    data: { firstName?: string; lastName?: string; status?: UserStatus }
  ): Promise<User> {
    try {
      const user = await User.findByPk(userId);

      if (!user) {
        throw new Error('User not found');
      }

      // Store old values for change tracking
      const changes: Record<string, any> = {};
      if (data.firstName && data.firstName !== user.firstName) {
        changes.firstName = { old: user.firstName, new: data.firstName };
      }
      if (data.lastName && data.lastName !== user.lastName) {
        changes.lastName = { old: user.lastName, new: data.lastName };
      }
      if (data.status && data.status !== user.status) {
        changes.status = { old: user.status, new: data.status };
      }

      await user.update(data);

      logger.info(`User updated: ${userId}`);

      // Publish user.updated event if there were changes
      if (Object.keys(changes).length > 0) {
        await eventPublisher.publish<UserUpdatedPayload>(
          EventTypes.USER_UPDATED,
          {
            userId: user.id,
            email: user.email,
            changes,
          },
          {
            userId: user.id,
          }
        );
      }

      return user;
    } catch (error) {
      logger.error('Update user error:', error);
      throw error;
    }
  }

  /**
   * Delete user
   */
  async deleteUser(userId: string): Promise<void> {
    try {
      const user = await User.findByPk(userId);

      if (!user) {
        throw new Error('User not found');
      }

      const email = user.email;

      await user.destroy();

      logger.info(`User deleted: ${userId}`);

      // Publish user.deleted event
      await eventPublisher.publish<UserDeletedPayload>(
        EventTypes.USER_DELETED,
        {
          userId,
          email,
          deletedAt: new Date(),
        },
        {
          userId,
        }
      );
    } catch (error) {
      logger.error('Delete user error:', error);
      throw error;
    }
  }

  /**
   * Get user roles
   */
  async getUserRoles(userId: string): Promise<Role[]> {
    try {
      const user = await User.findByPk(userId, {
        include: [{ model: Role, as: 'roles' }],
      });

      if (!user) {
        throw new Error('User not found');
      }

      return (user as any).roles || [];
    } catch (error) {
      logger.error('Get user roles error:', error);
      throw error;
    }
  }

  /**
   * Assign role to user
   */
  async assignRole(userId: string, roleId: string, assignedBy?: string): Promise<void> {
    try {
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const role = await Role.findByPk(roleId);
      if (!role) {
        throw new Error('Role not found');
      }

      // Check if role is already assigned
      const existingAssignment = await UserRole.findOne({
        where: { userId, roleId },
      });

      if (existingAssignment) {
        throw new Error('Role already assigned to user');
      }

      await UserRole.create({ userId, roleId });

      logger.info(`Role ${role.name} assigned to user ${userId}`);

      // Publish role.assigned event
      await eventPublisher.publish<RoleAssignedPayload>(
        EventTypes.ROLE_ASSIGNED,
        {
          userId,
          roleId,
          roleName: role.name,
          assignedBy: assignedBy || 'system',
          assignedAt: new Date(),
        },
        {
          userId,
        }
      );
    } catch (error) {
      logger.error('Assign role error:', error);
      throw error;
    }
  }

  /**
   * Remove role from user
   */
  async removeRole(userId: string, roleId: string): Promise<void> {
    try {
      const deleted = await UserRole.destroy({
        where: { userId, roleId },
      });

      if (deleted === 0) {
        throw new Error('Role assignment not found');
      }

      logger.info(`Role removed from user ${userId}`);
    } catch (error) {
      logger.error('Remove role error:', error);
      throw error;
    }
  }

  /**
   * Check if user has permission
   */
  async hasPermission(userId: string, permission: string): Promise<boolean> {
    try {
      const roles = await this.getUserRoles(userId);

      // Admin has all permissions
      if (roles.some(role => role.name === 'admin')) {
        return true;
      }

      // Check if any role has the permission
      return roles.some(role => {
        const permissions = role.permissions || [];
        return permissions.includes('*') || permissions.includes(permission);
      });
    } catch (error) {
      logger.error('Check permission error:', error);
      return false;
    }
  }
}

export const userService = new UserService();
