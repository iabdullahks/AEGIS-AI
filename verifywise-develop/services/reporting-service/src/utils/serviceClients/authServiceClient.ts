import { authServiceClient } from '../serviceClient';
import logger from '../logger';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}

export class AuthServiceClient {
  async getUser(userId: string): Promise<User | null> {
    try {
      return await authServiceClient.get<User>(`/api/users/${userId}`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Failed to get user ${userId}:`, error);
      throw new Error(`Failed to retrieve user: ${error.message}`);
    }
  }

  async getUsers(page: number = 1, limit: number = 50): Promise<{
    data: User[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      return await authServiceClient.get<any>('/api/users', {
        params: { page, limit },
        cacheTtl: 60 // Cache for 1 minute
      });
    } catch (error: any) {
      logger.error('Failed to get users:', error);
      throw new Error(`Failed to retrieve users: ${error.message}`);
    }
  }

  async getUsersByIds(userIds: string[]): Promise<User[]> {
    try {
      if (userIds.length === 0) return [];
      
      return await authServiceClient.post<User[]>('/api/users/batch', {
        userIds
      });
    } catch (error: any) {
      logger.error('Failed to get users by IDs:', error);
      throw new Error(`Failed to retrieve users: ${error.message}`);
    }
  }

  async getRoles(): Promise<Role[]> {
    try {
      return await authServiceClient.get<Role[]>('/api/roles', {
        cacheTtl: 600 // Cache for 10 minutes
      });
    } catch (error: any) {
      logger.error('Failed to get roles:', error);
      throw new Error(`Failed to retrieve roles: ${error.message}`);
    }
  }

  async getUserRole(userId: string): Promise<Role[]> {
    try {
      return await authServiceClient.get<Role[]>(`/api/users/${userId}/roles`, {
        cacheTtl: 300 // Cache for 5 minutes
      });
    } catch (error: any) {
      logger.error(`Failed to get user roles for ${userId}:`, error);
      throw new Error(`Failed to retrieve user roles: ${error.message}`);
    }
  }

  // Graceful fallback methods
  async getUserSafely(userId: string): Promise<User | null> {
    try {
      return await this.getUser(userId);
    } catch (error) {
      logger.warn(`Failed to get user ${userId}, returning null:`, error);
      return null;
    }
  }

  async getUsersSafely(userIds: string[]): Promise<User[]> {
    try {
      return await this.getUsersByIds(userIds);
    } catch (error) {
      logger.warn('Failed to get users, returning empty array:', error);
      return [];
    }
  }
}

export const authService = new AuthServiceClient();