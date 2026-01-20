import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/userService';
import { logger } from '../utils/logger';

/**
 * Middleware to check if user has specific permission
 */
export const requirePermission = (permission: string) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as any).user;

      if (!user) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'User not authenticated',
        });
        return;
      }

      const hasPermission = await userService.hasPermission(user.userId, permission);

      if (!hasPermission) {
        res.status(403).json({
          error: 'Forbidden',
          message: `Permission denied: ${permission}`,
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Permission middleware error:', error);
      res.status(403).json({
        error: 'Forbidden',
        message: 'Permission check failed',
      });
    }
  };
};

/**
 * Middleware to check if user can access their own resource or is admin
 */
export const requireOwnershipOrAdmin = (userIdParam: string = 'id') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = (req as any).user;

      if (!user) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'User not authenticated',
        });
        return;
      }

      const resourceUserId = req.params[userIdParam];
      const isOwner = user.userId === resourceUserId;
      const isAdmin = user.roles?.includes('admin');

      if (!isOwner && !isAdmin) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only access your own resources',
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Ownership middleware error:', error);
      res.status(403).json({
        error: 'Forbidden',
        message: 'Access check failed',
      });
    }
  };
};
