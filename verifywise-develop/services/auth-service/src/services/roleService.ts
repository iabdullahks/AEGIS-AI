import { Role } from '../models';
import { logger } from '../utils/logger';

export class RoleService {
  /**
   * Get all roles
   */
  async getAllRoles(): Promise<Role[]> {
    try {
      const roles = await Role.findAll({
        order: [['name', 'ASC']],
      });

      return roles;
    } catch (error) {
      logger.error('Get all roles error:', error);
      throw error;
    }
  }

  /**
   * Get role by ID
   */
  async getRoleById(roleId: string): Promise<Role | null> {
    try {
      const role = await Role.findByPk(roleId);
      return role;
    } catch (error) {
      logger.error('Get role by ID error:', error);
      throw error;
    }
  }

  /**
   * Get role by name
   */
  async getRoleByName(name: string): Promise<Role | null> {
    try {
      const role = await Role.findOne({ where: { name } });
      return role;
    } catch (error) {
      logger.error('Get role by name error:', error);
      throw error;
    }
  }

  /**
   * Create a new role
   */
  async createRole(data: {
    name: string;
    description?: string;
    permissions: string[];
  }): Promise<Role> {
    try {
      // Check if role already exists
      const existingRole = await Role.findOne({ where: { name: data.name } });
      if (existingRole) {
        throw new Error('Role with this name already exists');
      }

      const role = await Role.create(data);

      logger.info(`Role created: ${role.name}`);

      return role;
    } catch (error) {
      logger.error('Create role error:', error);
      throw error;
    }
  }

  /**
   * Update role
   */
  async updateRole(
    roleId: string,
    data: { name?: string; description?: string; permissions?: string[] }
  ): Promise<Role> {
    try {
      const role = await Role.findByPk(roleId);

      if (!role) {
        throw new Error('Role not found');
      }

      // If updating name, check for conflicts
      if (data.name && data.name !== role.name) {
        const existingRole = await Role.findOne({ where: { name: data.name } });
        if (existingRole) {
          throw new Error('Role with this name already exists');
        }
      }

      await role.update(data);

      logger.info(`Role updated: ${roleId}`);

      return role;
    } catch (error) {
      logger.error('Update role error:', error);
      throw error;
    }
  }

  /**
   * Delete role
   */
  async deleteRole(roleId: string): Promise<void> {
    try {
      const role = await Role.findByPk(roleId);

      if (!role) {
        throw new Error('Role not found');
      }

      // Prevent deletion of system roles
      const systemRoles = ['admin', 'user', 'editor', 'viewer', 'auditor'];
      if (systemRoles.includes(role.name)) {
        throw new Error('Cannot delete system role');
      }

      await role.destroy();

      logger.info(`Role deleted: ${roleId}`);
    } catch (error) {
      logger.error('Delete role error:', error);
      throw error;
    }
  }
}

export const roleService = new RoleService();
