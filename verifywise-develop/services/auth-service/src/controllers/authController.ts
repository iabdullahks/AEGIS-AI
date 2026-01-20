import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/authService';
import { RegisterRequest, LoginRequest } from '../types';
import { logger } from '../utils/logger';

export class AuthController {
  /**
   * Register a new user
   */
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data: RegisterRequest = req.body;

      // Validate required fields
      if (!data.email || !data.password || !data.firstName || !data.lastName) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Email, password, firstName, and lastName are required',
        });
        return;
      }

      const result = await authService.register(data);

      res.status(201).json({
        message: 'User registered successfully',
        user: result.user.toJSON(),
        tokens: result.tokens,
      });
    } catch (error) {
      logger.error('Register controller error:', error);
      if (error instanceof Error) {
        res.status(400).json({
          error: 'Registration Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }

  /**
   * Login user
   */
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data: LoginRequest = req.body;

      // Validate required fields
      if (!data.email || !data.password) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Email and password are required',
        });
        return;
      }

      const result = await authService.login(data);

      res.status(200).json({
        message: 'Login successful',
        user: result.user.toJSON(),
        tokens: result.tokens,
      });
    } catch (error) {
      logger.error('Login controller error:', error);
      if (error instanceof Error) {
        res.status(401).json({
          error: 'Authentication Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }

  /**
   * Refresh access token
   */
  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Refresh token is required',
        });
        return;
      }

      const tokens = await authService.refreshToken(refreshToken);

      res.status(200).json({
        message: 'Token refreshed successfully',
        tokens,
      });
    } catch (error) {
      logger.error('Refresh token controller error:', error);
      if (error instanceof Error) {
        res.status(401).json({
          error: 'Token Refresh Failed',
          message: error.message,
        });
      } else {
        next(error);
      }
    }
  }

  /**
   * Logout user
   */
  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { refreshToken } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'User not authenticated',
        });
        return;
      }

      await authService.logout(userId, refreshToken);

      res.status(200).json({
        message: 'Logout successful',
      });
    } catch (error) {
      logger.error('Logout controller error:', error);
      next(error);
    }
  }

  /**
   * Get current user profile
   */
  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'User not authenticated',
        });
        return;
      }

      const { User, Role } = await import('../models');
      const user = await User.findByPk(userId, {
        include: [{ model: Role, as: 'roles' }],
      });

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
      logger.error('Get profile controller error:', error);
      next(error);
    }
  }
}

export const authController = new AuthController();
