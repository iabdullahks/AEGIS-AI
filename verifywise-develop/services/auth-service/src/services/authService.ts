import { User, Role, Session } from '../models';
import { hashPassword, comparePassword, validatePasswordStrength } from '../utils/password';
import { generateTokens, verifyRefreshToken, hashToken } from '../utils/jwt';
import { RegisterRequest, LoginRequest, AuthToken, UserStatus, EventTypes, UserRegisteredPayload, UserLoggedInPayload } from '../types';
import { logger } from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';

export class AuthService {
  /**
   * Register a new user
   */
  async register(data: RegisterRequest): Promise<{ user: User; tokens: AuthToken }> {
    try {
      // Validate password strength
      const passwordValidation = validatePasswordStrength(data.password);
      if (!passwordValidation.valid) {
        throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
      }

      // Check if user already exists
      const existingUser = await User.findOne({ where: { email: data.email } });
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      // Hash password
      const passwordHash = await hashPassword(data.password);

      // Create user
      const user = await User.create({
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        status: UserStatus.ACTIVE,
      });

      // Assign default 'user' role
      const userRole = await Role.findOne({ where: { name: 'user' } });
      if (userRole) {
        await (user as any).addRole(userRole);
      }

      // Generate tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        roles: ['user'],
      });

      // Store refresh token session
      await this.createSession(user.id, tokens.refreshToken);

      logger.info(`User registered successfully: ${user.email}`);

      // Publish user.registered event
      await eventPublisher.publish<UserRegisteredPayload>(
        EventTypes.USER_REGISTERED,
        {
          userId: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        {
          userId: user.id,
        }
      );

      return { user, tokens };
    } catch (error) {
      logger.error('Registration error:', error);
      throw error;
    }
  }

  /**
   * Login user
   */
  async login(data: LoginRequest): Promise<{ user: User; tokens: AuthToken }> {
    try {
      // Find user by email
      const user = await User.findOne({
        where: { email: data.email },
        include: [{ model: Role, as: 'roles' }],
      });

      if (!user) {
        throw new Error('Invalid email or password');
      }

      // Check user status
      if (user.status !== UserStatus.ACTIVE) {
        throw new Error(`Account is ${user.status}. Please contact support.`);
      }

      // Verify password
      const isPasswordValid = await comparePassword(data.password, user.passwordHash);
      if (!isPasswordValid) {
        throw new Error('Invalid email or password');
      }

      // Get user roles
      const roles = ((user as any).roles || []).map((role: Role) => role.name);

      // Generate tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        roles,
      });

      // Store refresh token session
      await this.createSession(user.id, tokens.refreshToken);

      // Update last login timestamp
      await user.update({ lastLoginAt: new Date() });

      logger.info(`User logged in successfully: ${user.email}`);

      // Publish user.logged_in event
      await eventPublisher.publish<UserLoggedInPayload>(
        EventTypes.USER_LOGGED_IN,
        {
          userId: user.id,
          email: user.email,
          loginTime: new Date(),
        },
        {
          userId: user.id,
        }
      );

      return { user, tokens };
    } catch (error) {
      logger.error('Login error:', error);
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<AuthToken> {
    try {
      // Verify refresh token
      const payload = verifyRefreshToken(refreshToken);

      // Check if session exists
      const tokenHash = hashToken(refreshToken);
      const session = await Session.findOne({
        where: {
          userId: payload.userId,
          tokenHash,
        },
      });

      if (!session || session.isExpired()) {
        throw new Error('Invalid or expired refresh token');
      }

      // Get user with roles
      const user = await User.findByPk(payload.userId, {
        include: [{ model: Role, as: 'roles' }],
      });

      if (!user || user.status !== UserStatus.ACTIVE) {
        throw new Error('User not found or inactive');
      }

      // Get user roles
      const roles = ((user as any).roles || []).map((role: Role) => role.name);

      // Generate new tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        roles,
      });

      // Delete old session and create new one
      await session.destroy();
      await this.createSession(user.id, tokens.refreshToken);

      logger.info(`Token refreshed for user: ${user.email}`);

      return tokens;
    } catch (error) {
      logger.error('Token refresh error:', error);
      throw error;
    }
  }

  /**
   * Logout user
   */
  async logout(userId: string, refreshToken?: string): Promise<void> {
    try {
      if (refreshToken) {
        // Delete specific session
        const tokenHash = hashToken(refreshToken);
        await Session.destroy({
          where: {
            userId,
            tokenHash,
          },
        });
      } else {
        // Delete all sessions for user
        await Session.destroy({
          where: { userId },
        });
      }

      logger.info(`User logged out: ${userId}`);
    } catch (error) {
      logger.error('Logout error:', error);
      throw error;
    }
  }

  /**
   * Create a session for refresh token
   */
  private async createSession(userId: string, refreshToken: string): Promise<Session> {
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + 604800); // 7 days

    return Session.create({
      userId,
      tokenHash,
      expiresAt,
    });
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<number> {
    try {
      const count = await Session.destroy({
        where: {
          expiresAt: {
            [require('sequelize').Op.lt]: new Date(),
          },
        },
      });

      logger.info(`Cleaned up ${count} expired sessions`);
      return count;
    } catch (error) {
      logger.error('Session cleanup error:', error);
      throw error;
    }
  }
}

export const authService = new AuthService();
