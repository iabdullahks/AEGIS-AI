import axios from 'axios';
import { config } from '../config';
import { User, Role } from '../models';
import { generateTokens } from '../utils/jwt';
import { OAuthProfile, UserStatus, AuthToken } from '../types';
import { logger } from '../utils/logger';

export class OAuthService {
  /**
   * Get Google OAuth2 authorization URL
   */
  getGoogleAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: config.oauth.google.clientId,
      redirect_uri: config.oauth.google.callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'consent',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /**
   * Handle Google OAuth2 callback
   */
  async handleGoogleCallback(code: string): Promise<{ user: User; tokens: AuthToken }> {
    try {
      // Exchange code for tokens
      const tokenResponse = await axios.post('https://oauth2.googleapis.com/token', {
        code,
        client_id: config.oauth.google.clientId,
        client_secret: config.oauth.google.clientSecret,
        redirect_uri: config.oauth.google.callbackUrl,
        grant_type: 'authorization_code',
      });

      const { access_token } = tokenResponse.data;

      // Get user info from Google
      const userInfoResponse = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });

      const googleUser = userInfoResponse.data;

      // Create OAuth profile
      const profile: OAuthProfile = {
        id: googleUser.id,
        email: googleUser.email,
        firstName: googleUser.given_name || '',
        lastName: googleUser.family_name || '',
        provider: 'google',
      };

      // Find or create user
      return await this.findOrCreateOAuthUser(profile);
    } catch (error) {
      logger.error('Google OAuth callback error:', error);
      throw new Error('Google authentication failed');
    }
  }

  /**
   * Get Microsoft OAuth2 authorization URL
   */
  getMicrosoftAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: config.oauth.microsoft.clientId,
      redirect_uri: config.oauth.microsoft.callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      response_mode: 'query',
    });

    const tenantId = config.oauth.microsoft.tenantId || 'common';
    return `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?${params.toString()}`;
  }

  /**
   * Handle Microsoft OAuth2 callback
   */
  async handleMicrosoftCallback(code: string): Promise<{ user: User; tokens: AuthToken }> {
    try {
      const tenantId = config.oauth.microsoft.tenantId || 'common';

      // Exchange code for tokens
      const tokenResponse = await axios.post(
        `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
        new URLSearchParams({
          code,
          client_id: config.oauth.microsoft.clientId,
          client_secret: config.oauth.microsoft.clientSecret,
          redirect_uri: config.oauth.microsoft.callbackUrl,
          grant_type: 'authorization_code',
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      const { access_token } = tokenResponse.data;

      // Get user info from Microsoft Graph
      const userInfoResponse = await axios.get('https://graph.microsoft.com/v1.0/me', {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });

      const msUser = userInfoResponse.data;

      // Create OAuth profile
      const profile: OAuthProfile = {
        id: msUser.id,
        email: msUser.mail || msUser.userPrincipalName,
        firstName: msUser.givenName || '',
        lastName: msUser.surname || '',
        provider: 'microsoft',
      };

      // Find or create user
      return await this.findOrCreateOAuthUser(profile);
    } catch (error) {
      logger.error('Microsoft OAuth callback error:', error);
      throw new Error('Microsoft authentication failed');
    }
  }

  /**
   * Find or create user from OAuth profile
   */
  private async findOrCreateOAuthUser(
    profile: OAuthProfile
  ): Promise<{ user: User; tokens: AuthToken }> {
    try {
      // Check if user exists
      let user = await User.findOne({
        where: { email: profile.email },
        include: [{ model: Role, as: 'roles' }],
      });

      if (!user) {
        // Create new user
        user = await User.create({
          email: profile.email,
          passwordHash: '', // OAuth users don't have passwords
          firstName: profile.firstName,
          lastName: profile.lastName,
          status: UserStatus.ACTIVE,
        });

        // Assign default 'user' role
        const userRole = await Role.findOne({ where: { name: 'user' } });
        if (userRole) {
          await (user as any).addRole(userRole);
        }

        logger.info(`New OAuth user created: ${user.email} (${profile.provider})`);
      } else {
        // Update last login
        await user.update({ lastLoginAt: new Date() });
        logger.info(`OAuth user logged in: ${user.email} (${profile.provider})`);
      }

      // Get user roles
      const roles = ((user as any).roles || []).map((role: Role) => role.name);

      // Generate tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        roles,
      });

      return { user, tokens };
    } catch (error) {
      logger.error('Find or create OAuth user error:', error);
      throw error;
    }
  }
}

export const oauthService = new OAuthService();
