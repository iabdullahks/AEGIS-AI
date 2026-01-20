import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/userService';
import { logger } from '../utils/logger';

export class UserController {
  /**
   * Get all users
   */
  async getAllUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status } = req.query;
      const users = await userService.getAllUsers({
        status: status as any,
      });

      res.status(200).json({
        users: users.map(user => user.toJSON()),
      });
    } catch (error) {
      logger.error('Get all users controller error:', error);
      next(error);
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = await userService.getUserById(id);

      if (!user) {
        res.status(404).json({
          error: 'Not Found',
          message: 'User not found',
        });
        return;
      }

      res.status(200).json({
        user: user.toJSON(),
      });
    } catch (error) {
      logger.error('Get user by ID controller error:', error);
      next(error);
    }
  }

  /**
   * Update user
   */
  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const user = await userService.updateUser(id, data);

      res.status(200).json({
        message: 'User updated successfully',
        user: user.toJSON(),
      });
    } catch (error) {
      logger.error('Update user controller error:', error);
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
   * Delete user
   */
  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      await userService.deleteUser(id);

      res.status(200).json({
        message: 'User deleted successfully',
      });
    } catch (error) {
      logger.error('Delete user controller error:', error);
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

  /**
   * Get user roles
   */
  async getUserRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const roles = await userService.getUserRoles(id);

      res.status(200).json({
        roles,
      });
    } catch (error) {
      logger.error('Get user roles controller error:', error);
      next(error);
    }
  }

  /**
   * Assign role to user
   */
  async assignRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { roleId } = req.body;

      if (!roleId) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'roleId is required',
        });
        return;
      }

      await userService.assignRole(id, roleId);

      res.status(200).json({
        message: 'Role assigned successfully',
      });
    } catch (error) {
      logger.error('Assign role controller error:', error);
      if (error instanceof Error) {
        res.status(400).json({
          error: 'Assignment Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }

  /**
   * Remove role from user
   */
  async removeRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, roleId } = req.params;

      await userService.removeRole(id, roleId);

      res.status(200).json({
        message: 'Role removed successfully',
      });
    } catch (error) {
      logger.error('Remove role controller error:', error);
      if (error instanceof Error) {
        res.status(400).json({
          error: 'Removal Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }
}

export const userController = new UserController();
