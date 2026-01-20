import { Request, Response, NextFunction } from 'express';
import { oauthService } from '../services/oauthService';
import { logger } from '../utils/logger';

export class OAuthController {
  /**
   * Get Google OAuth2 authorization URL
   */
  getGoogleAuthUrl(_req: Request, res: Response, next: NextFunction): void {
    try {
      const authUrl = oauthService.getGoogleAuthUrl();
      res.status(200).json({
        authUrl,
      });
    } catch (error) {
      logger.error('Get Google auth URL error:', error);
      next(error);
    }
  }

  /**
   * Handle Google OAuth2 callback
   */
  async handleGoogleCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { code } = req.query;

      if (!code || typeof code !== 'string') {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Authorization code is required',
        });
        return;
      }

      const result = await oauthService.handleGoogleCallback(code);

      res.status(200).json({
        message: 'Google authentication successful',
        user: result.user.toJSON(),
        tokens: result.tokens,
      });
    } catch (error) {
      logger.error('Google callback controller error:', error);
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
   * Get Microsoft OAuth2 authorization URL
   */
  getMicrosoftAuthUrl(_req: Request, res: Response, next: NextFunction): void {
    try {
      const authUrl = oauthService.getMicrosoftAuthUrl();
      res.status(200).json({
        authUrl,
      });
    } catch (error) {
      logger.error('Get Microsoft auth URL error:', error);
      next(error);
    }
  }

  /**
   * Handle Microsoft OAuth2 callback
   */
  async handleMicrosoftCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { code } = req.query;

      if (!code || typeof code !== 'string') {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Authorization code is required',
        });
        return;
      }

      const result = await oauthService.handleMicrosoftCallback(code);

      res.status(200).json({
        message: 'Microsoft authentication successful',
        user: result.user.toJSON(),
        tokens: result.tokens,
      });
    } catch (error) {
      logger.error('Microsoft callback controller error:', error);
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
}

export const oauthController = new OAuthController();
