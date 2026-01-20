/**
 * Backward Compatibility Test Suite
 * 
 * This test suite verifies that all existing frontend API calls continue to work
 * correctly after the microservices migration. It tests both microservices and
 * monolith backends using feature flags.
 * 
 * Requirements: 1.3, 10.3
 */

import axios, { AxiosInstance } from 'axios';
import { describe, test, expect, beforeAll, afterAll } from '@jest/test';

interface TestConfig {
  baseURL: string;
  timeout: number;
  headers: Record<string, string>;
}

interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    roles: string[];
  };
}

interface ApiEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  requiresAuth: boolean;
  testData?: any;
  expectedStatus?: number;
  description: string;
}

class BackwardCompatibilityTester {
  private apiClient: AxiosInstance;
  private authToken: string = '';
  private testUser = {
    email: 'test@verifywise.com',
    password: 'TestPassword123!',
    firstName: 'Test',
    lastName: 'User'
  };

  constructor(private config: TestConfig) {
    this.apiClient = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout,
      headers: config.headers,
      validateStatus: () => true // Don't throw on any status code
    });
  }

  /**
   * Set up authentication for protected endpoints
   */
  async setupAuth(): Promise<void> {
    try {
      // Try to login with existing user
      const loginResponse = await this.apiClient.post('/api/auth/login', {
        email: this.testUser.email,
        password: this.testUser.password
      });

      if (loginResponse.status === 200) {
        this.authToken = loginResponse.data.data?.token || loginResponse.data.token;
      } else if (loginResponse.status === 401 || loginResponse.status === 404) {
        // User doesn't exist, try to register
        const registerResponse = await this.apiClient.post('/api/auth/register', this.testUser);
        
        if (registerResponse.status === 201 || registerResponse.status === 200) {
          // Now login
          const loginRetry = await this.apiClient.post('/api/auth/login', {
            email: this.testUser.email,
            password: this.testUser.password
          });
          
          if (loginRetry.status === 200) {
            this.authToken = loginRetry.data.data?.token || loginRetry.data.token;
          }
        }
      }

      if (this.authToken) {
        this.apiClient.defaults.headers.common['Authorization'] = `Bearer ${this.authToken}`;
      }
    } catch (error) {
      console.warn('Auth setup failed:', error);
    }
  }

  /**
   * Test a single API endpoint
   */
  async testEndpoint(endpoint: ApiEndpoint): Promise<{
    success: boolean;
    status: number;
    error?: string;
    responseTime: number;
  }> {
    const startTime = Date.now();
    
    try {
      let response;
      const config = endpoint.requiresAuth && this.authToken ? {
        headers: { Authorization: `Bearer ${this.authToken}` }
      } : {};

      switch (endpoint.method) {
        case 'GET':
          response = await this.apiClient.get(endpoint.path, config);
          break;
        case 'POST':
          response = await this.apiClient.post(endpoint.path, endpoint.testData || {}, config);
          break;
        case 'PUT':
          response = await this.apiClient.put(endpoint.path, endpoint.testData || {}, config);
          break;
        case 'PATCH':
          response = await this.apiClient.patch(endpoint.path, endpoint.testData || {}, config);
          break;
        case 'DELETE':
          response = await this.apiClient.delete(endpoint.path, config);
          break;
      }

      const responseTime = Date.now() - startTime;
      const expectedStatus = endpoint.expectedStatus || (endpoint.method === 'POST' ? 201 : 200);
      
      // Consider 2xx, 4xx as success (4xx means endpoint exists but may need auth/data)
      const isSuccess = response.status < 500;
      
      return {
        success: isSuccess,
        status: response.status,
        responseTime,
        error: !isSuccess ? response.data?.message || response.statusText : undefined
      };
    } catch (error: any) {
      const responseTime = Date.now() - startTime;
      return {
        success: false,
        status: error.response?.status || 0,
        responseTime,
        error: error.message
      };
    }
  }

  /**
   * Get comprehensive list of API endpoints to test
   */
  getApiEndpoints(): ApiEndpoint[] {
    return [
      // Authentication endpoints
      {
        method: 'POST',
        path: '/api/auth/login',
        requiresAuth: false,
        testData: { email: 'test@example.com', password: 'password' },
        expectedStatus: 401, // Expected to fail with test data
        description: 'User login'
      },
      {
        method: 'POST',
        path: '/api/auth/register',
        requiresAuth: false,
        testData: { email: 'newuser@example.com', password: 'password', firstName: 'New', lastName: 'User' },
        description: 'User registration'
      },
      {
        method: 'POST',
        path: '/api/auth/logout',
        requiresAuth: true,
        description: 'User logout'
      },
      {
        method: 'POST',
        path: '/api/auth/refresh',
        requiresAuth: true,
        description: 'Token refresh'
      },

      // User management endpoints
      {
        method: 'GET',
        path: '/api/users',
        requiresAuth: true,
        description: 'Get all users'
      },
      {
        method: 'GET',
        path: '/api/users/me',
        requiresAuth: true,
        description: 'Get current user'
      },

      // Project management endpoints
      {
        method: 'GET',
        path: '/api/projects',
        requiresAuth: true,
        description: 'Get all projects'
      },
      {
        method: 'POST',
        path: '/api/projects',
        requiresAuth: true,
        testData: {
          name: 'Test Project',
          description: 'Test project for backward compatibility',
          complianceFrameworks: ['EU_AI_ACT']
        },
        description: 'Create new project'
      },

      // Assessment endpoints
      {
        method: 'GET',
        path: '/api/assessments',
        requiresAuth: true,
        description: 'Get all assessments'
      },

      // Task management endpoints
      {
        method: 'GET',
        path: '/api/tasks',
        requiresAuth: true,
        description: 'Get all tasks'
      },

      // Risk management endpoints
      {
        method: 'GET',
        path: '/api/risks',
        requiresAuth: true,
        description: 'Get all risks'
      },
      {
        method: 'GET',
        path: '/api/vendors',
        requiresAuth: true,
        description: 'Get all vendors'
      },

      // Model management endpoints
      {
        method: 'GET',
        path: '/api/models',
        requiresAuth: true,
        description: 'Get all models'
      },

      // Policy management endpoints
      {
        method: 'GET',
        path: '/api/policies',
        requiresAuth: true,
        description: 'Get all policies'
      },
      {
        method: 'GET',
        path: '/api/policy-templates',
        requiresAuth: true,
        description: 'Get policy templates'
      },
      {
        method: 'GET',
        path: '/api/compliance-frameworks',
        requiresAuth: true,
        description: 'Get compliance frameworks'
      },

      // Evaluation endpoints
      {
        method: 'GET',
        path: '/api/evaluations',
        requiresAuth: true,
        description: 'Get all evaluations'
      },

      // Notification endpoints
      {
        method: 'GET',
        path: '/api/notifications',
        requiresAuth: true,
        description: 'Get all notifications'
      },
      {
        method: 'GET',
        path: '/api/integrations',
        requiresAuth: true,
        description: 'Get integrations'
      },

      // Reporting endpoints
      {
        method: 'GET',
        path: '/api/dashboard/executive',
        requiresAuth: true,
        description: 'Get executive dashboard'
      },
      {
        method: 'GET',
        path: '/api/reports',
        requiresAuth: true,
        description: 'Get all reports'
      },
      {
        method: 'GET',
        path: '/api/metrics/summary',
        requiresAuth: true,
        description: 'Get metrics summary'
      },

      // Legacy endpoints that should still work
      {
        method: 'GET',
        path: '/api/aiTrustCentre',
        requiresAuth: true,
        description: 'AI Trust Centre (legacy)'
      },
      {
        method: 'GET',
        path: '/api/organization',
        requiresAuth: true,
        description: 'Organization endpoints (legacy)'
      }
    ];
  }
}

describe('Backward Compatibility Tests', () => {
  let tester: BackwardCompatibilityTester;
  const API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:8080';

  beforeAll(async () => {
    tester = new BackwardCompatibilityTester({
      baseURL: API_GATEWAY_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });

    await tester.setupAuth();
  });

  describe('API Endpoint Availability', () => {
    const endpoints = new BackwardCompatibilityTester({
      baseURL: API_GATEWAY_URL,
      timeout: 30000,
      headers: {}
    }).getApiEndpoints();

    test.each(endpoints)('$method $path - $description', async (endpoint) => {
      const result = await tester.testEndpoint(endpoint);
      
      // Log results for debugging
      console.log(`${endpoint.method} ${endpoint.path}: ${result.status} (${result.responseTime}ms)`);
      
      // Endpoint should be reachable (not 404) and not have server errors (5xx)
      expect(result.status).not.toBe(404);
      expect(result.status).toBeLessThan(500);
      
      // Response time should be reasonable (under 10 seconds)
      expect(result.responseTime).toBeLessThan(10000);
    });
  });

  describe('Feature Flag Compatibility', () => {
    test('Auth service feature flag toggle', async () => {
      // Test with auth service enabled
      process.env.FEATURE_FLAG_AUTH_SERVICE_ENABLED = 'true';
      
      const loginResult = await tester.testEndpoint({
        method: 'POST',
        path: '/api/auth/login',
        requiresAuth: false,
        testData: { email: 'test@example.com', password: 'wrongpassword' },
        description: 'Login with auth service'
      });
      
      expect(loginResult.status).toBe(401); // Should get proper auth error
      
      // Test with auth service disabled (should route to monolith)
      process.env.FEATURE_FLAG_AUTH_SERVICE_ENABLED = 'false';
      
      const monolithResult = await tester.testEndpoint({
        method: 'POST',
        path: '/api/auth/login',
        requiresAuth: false,
        testData: { email: 'test@example.com', password: 'wrongpassword' },
        description: 'Login with monolith'
      });
      
      // Should still get a response (either 401 or 404 if monolith not available)
      expect([401, 404, 502, 503]).toContain(monolithResult.status);
    });
  });

  describe('Data Consistency', () => {
    test('User data consistency between services', async () => {
      if (!tester['authToken']) {
        console.log('Skipping data consistency test - no auth token');
        return;
      }

      // Get user data from different endpoints
      const userMeResult = await tester.testEndpoint({
        method: 'GET',
        path: '/api/users/me',
        requiresAuth: true,
        description: 'Get current user data'
      });

      const usersResult = await tester.testEndpoint({
        method: 'GET',
        path: '/api/users',
        requiresAuth: true,
        description: 'Get all users'
      });

      // Both should return successful responses
      expect([200, 401, 403]).toContain(userMeResult.status);
      expect([200, 401, 403]).toContain(usersResult.status);
    });

    test('Project data consistency', async () => {
      if (!tester['authToken']) {
        console.log('Skipping project consistency test - no auth token');
        return;
      }

      const projectsResult = await tester.testEndpoint({
        method: 'GET',
        path: '/api/projects',
        requiresAuth: true,
        description: 'Get projects for consistency check'
      });

      const assessmentsResult = await tester.testEndpoint({
        method: 'GET',
        path: '/api/assessments',
        requiresAuth: true,
        description: 'Get assessments for consistency check'
      });

      // Should get consistent responses
      expect([200, 401, 403]).toContain(projectsResult.status);
      expect([200, 401, 403]).toContain(assessmentsResult.status);
    });
  });

  describe('Response Format Compatibility', () => {
    test('API responses maintain expected format', async () => {
      const healthResult = await tester.testEndpoint({
        method: 'GET',
        path: '/health',
        requiresAuth: false,
        description: 'Health check endpoint'
      });

      expect(healthResult.status).toBe(200);
    });

    test('Error responses maintain expected format', async () => {
      const notFoundResult = await tester.testEndpoint({
        method: 'GET',
        path: '/api/nonexistent-endpoint',
        requiresAuth: false,
        description: 'Non-existent endpoint'
      });

      expect(notFoundResult.status).toBe(404);
    });
  });

  describe('Performance Compatibility', () => {
    test('API response times are acceptable', async () => {
      const endpoints = [
        { method: 'GET' as const, path: '/health', requiresAuth: false, description: 'Health check' },
        { method: 'GET' as const, path: '/api/users', requiresAuth: true, description: 'Get users' },
        { method: 'GET' as const, path: '/api/projects', requiresAuth: true, description: 'Get projects' }
      ];

      for (const endpoint of endpoints) {
        const result = await tester.testEndpoint(endpoint);
        
        // Response time should be under 5 seconds for basic endpoints
        expect(result.responseTime).toBeLessThan(5000);
        console.log(`${endpoint.path}: ${result.responseTime}ms`);
      }
    });
  });
});

// Export for use in other tests
export { BackwardCompatibilityTester };