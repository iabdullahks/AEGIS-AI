import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config';
import { JWTPayload, AuthToken } from '../types';

/**
 * Generate access and refresh tokens
 */
export const generateTokens = (payload: Omit<JWTPayload, 'iat' | 'exp'>): AuthToken => {
  const accessToken = jwt.sign(payload, config.auth.jwtSecret, {
    expiresIn: config.auth.jwtExpiresIn,
  });

  const refreshToken = jwt.sign(
    { userId: payload.userId },
    config.auth.jwtRefreshSecret,
    {
      expiresIn: config.auth.jwtRefreshExpiresIn,
    }
  );

  return {
    accessToken,
    refreshToken,
    expiresIn: config.auth.jwtExpiresIn,
  };
};

/**
 * Verify and decode access token
 */
export const verifyAccessToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, config.auth.jwtSecret) as JWTPayload;
  } catch (error) {
    throw new Error('Invalid or expired access token');
  }
};

/**
 * Verify and decode refresh token
 */
export const verifyRefreshToken = (token: string): { userId: string } => {
  try {
    return jwt.verify(token, config.auth.jwtRefreshSecret) as { userId: string };
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};

/**
 * Hash a token for storage (used for refresh tokens)
 */
export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Extract token from Authorization header
 */
export const extractTokenFromHeader = (authHeader?: string): string | null => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.substring(7);
};
