import { Request, Response, NextFunction } from 'express';
import { roleService } from '../services/roleService';
import { logger } from '../utils/logger';

export class RoleController {
  /**
   * Get all roles
   */
  async getAllRoles(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const roles = await roleService.getAllRoles();

      res.status(200).json({
        roles,
      });
    } catch (error) {
      logger.error('Get all roles controller error:', error);
      next(error);
    }
  }

  /**
   * Get role by ID
   */
  async getRoleById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const role = await roleService.getRoleById(id);

      if (!role) {
        res.status(404).json({
          error: 'Not Found',
          message: 'Role not found',
        });
        return;
      }

      res.status(200).json({
        role,
      });
    } catch (error) {
      logger.error('Get role by ID controller error:', error);
      next(error);
    }
  }

  /**
   * Create role
   */
  async createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, description, permissions } = req.body;

      if (!name || !permissions) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'name and permissions are required',
        });
        return;
      }

      const role = await roleService.createRole({
        name,
        description,
        permissions,
      });

      res.status(201).json({
        message: 'Role created successfully',
        role,
      });
    } catch (error) {
      logger.error('Create role controller error:', error);
      if (error instanceof Error) {
        res.status(400).json({
          error: 'Creation Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }

  /**
   * Update role
   */
  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const role = await roleService.updateRole(id, data);

      res.status(200).json({
        message: 'Role updated successfully',
        role,
      });
    } catch (error) {
      logger.error('Update role controller error:', error);
      if (error instanceof Error) {
        res.status(400).json({
          error: 'Update Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }

  /**
   * Delete role
   */
  async deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      await roleService.deleteRole(id);

      res.status(200).json({
        message: 'Role deleted successfully',
      });
    } catch (error) {
      logger.error('Delete role controller error:', error);
      if (error instanceof Error) {
        res.status(400).json({
          error: 'Delete Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }
}

export const roleController = new RoleController();
