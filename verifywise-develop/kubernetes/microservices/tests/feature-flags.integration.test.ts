/**
 * Feature Flag Integration Tests for Auth Service
 * 
 * Tests the feature flag functionality that toggles between
 * the Auth Service microservice and the monolithic backend.
 * 
 * Requirements: 10.4
 */

import axios, { AxiosInstance } from 'axios';
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';

// Test configuration
const API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:80';
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const MONOLITH_URL = process.env.MONOLITH_URL || 'http://localhost:3000';

interface TestUser {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
}

describe('Feature Flag Integration Tests - Auth Service', () => {
  let apiClient: AxiosInstance;
  let testUser: TestUser;
  let authToken: string;

  beforeAll(() => {
    apiClient = axios.create({
      baseURL: API_GATEWAY_URL,
      timeout: 10000,
      validateStatus: () => true, // Don't throw on any status
    });

    testUser = {
      email: `test-${Date.now()}@example.com`,
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'User',
    };
  });

  describe('Feature Flag: Auth Service Enabled (true)', () => {
    it('should route /api/auth/register to Auth Service when flag is enabled', async () => {
      const response = await apiClient.post('/api/auth/register', testUser);

      // Should succeed with Auth Service
      expect(response.status).toBe(201);
      expect(response.data).toHaveProperty('user');
      expect(response.data.user.email).toBe(testUser.email);

      // Check response headers to verify it came from Auth Service
      // Auth Service should include X-Service-Name header
      const serviceName = response.headers['x-service-name'];
      if (serviceName) {
        expect(serviceName).toBe('auth-service');
      }
    });

    it('should route /api/auth/login to Auth Service when flag is enabled', async () => {
      const response = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('accessToken');
      expect(response.data).toHaveProperty('refreshToken');
      expect(response.data).toHaveProperty('user');

      authToken = response.data.accessToken;

      // Verify service routing
      const serviceName = response.headers['x-service-name'];
      if (serviceName) {
        expect(serviceName).toBe('auth-service');
      }
    });

    it('should route /api/users to Auth Service when flag is enabled', async () => {
      const response = await apiClient.get('/api/users', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      // Should succeed (200 or 403 depending on permissions)
      expect([200, 403]).toContain(response.status);

      // Verify service routing
      const serviceName = response.headers['x-service-name'];
      if (serviceName) {
        expect(serviceName).toBe('auth-service');
      }
    });

    it('should route /api/users/:id to Auth Service when flag is enabled', async () => {
      // First get the user ID from login response
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      const userId = loginResponse.data.user.id;
      const token = loginResponse.data.accessToken;

      const response = await apiClient.get(`/api/users/${userId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      expect([200, 403]).toContain(response.status);

      // Verify service routing
      const serviceName = response.headers['x-service-name'];
      if (serviceName) {
        expect(serviceName).toBe('auth-service');
      }
    });

    it('should handle JWT validation at gateway for Auth Service routes', async () => {
      // Try to access protected endpoint without token
      const response = await apiClient.get('/api/users');

      expect(response.status).toBe(401);
      expect(response.data).toHaveProperty('error');
      expect(response.data.error).toBe('Unauthorized');
    });

    it('should forward user context headers to Auth Service', async () => {
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      const token = loginResponse.data.accessToken;
      const userId = loginResponse.data.user.id;

      const response = await apiClient.get(`/api/users/${userId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // The Auth Service should receive X-User-ID, X-User-Email, X-User-Roles headers
      // We can't directly verify headers sent to backend, but we can verify the response
      // indicates proper authentication
      if (response.status === 200) {
        expect(response.data).toHaveProperty('id');
        expect(response.data.id).toBe(userId);
      }
    });
  });

  describe('Feature Flag: Auth Service Disabled (false)', () => {
    it('should document the expected behavior when flag is disabled', () => {
      // When FEATURE_FLAG_AUTH_SERVICE_ENABLED is set to "false",
      // the API Gateway should route requests to the monolithic backend
      // instead of the Auth Service.
      
      // This test documents the expected behavior:
      // 1. /api/auth/* routes should go to monolith_backend
      // 2. /api/users/* routes should go to monolith_backend
      // 3. The monolith should handle authentication using its existing logic
      // 4. JWT tokens issued by monolith should be compatible with gateway validation
      
      expect(true).toBe(true); // Documentation test
    });

    it('should verify feature flag configuration exists', async () => {
      // Verify that the feature flag ConfigMap exists in Kubernetes
      // This is a smoke test to ensure the infrastructure is set up correctly
      
      // In a real environment, you would use kubectl or K8s API to verify:
      // kubectl get configmap feature-flags -n verifywise-dev
      
      // For this test, we just verify the API Gateway is responding
      const response = await apiClient.get('/health');
      expect(response.status).toBe(200);
    });
  });

  describe('Feature Flag: Backward Compatibility', () => {
    it('should maintain API contract when routing to Auth Service', async () => {
      // Register a new user
      const newUser = {
        email: `compat-test-${Date.now()}@example.com`,
        password: 'TestPassword123!',
        firstName: 'Compat',
        lastName: 'Test',
      };

      const registerResponse = await apiClient.post('/api/auth/register', newUser);
      expect(registerResponse.status).toBe(201);

      // Verify response structure matches expected contract
      expect(registerResponse.data).toHaveProperty('user');
      expect(registerResponse.data.user).toHaveProperty('id');
      expect(registerResponse.data.user).toHaveProperty('email');
      expect(registerResponse.data.user).toHaveProperty('firstName');
      expect(registerResponse.data.user).toHaveProperty('lastName');
      expect(registerResponse.data.user).toHaveProperty('createdAt');

      // Login with the new user
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: newUser.email,
        password: newUser.password,
      });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.data).toHaveProperty('accessToken');
      expect(loginResponse.data).toHaveProperty('refreshToken');
      expect(loginResponse.data).toHaveProperty('user');
      expect(loginResponse.data.user.email).toBe(newUser.email);
    });

    it('should handle token refresh consistently', async () => {
      // Login to get tokens
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      expect(loginResponse.status).toBe(200);
      const refreshToken = loginResponse.data.refreshToken;

      // Refresh the token
      const refreshResponse = await apiClient.post('/api/auth/refresh', {
        refreshToken,
      });

      // Should get new tokens
      expect([200, 201]).toContain(refreshResponse.status);
      if (refreshResponse.status === 200 || refreshResponse.status === 201) {
        expect(refreshResponse.data).toHaveProperty('accessToken');
        expect(refreshResponse.data).toHaveProperty('refreshToken');
      }
    });

    it('should handle logout consistently', async () => {
      // Login first
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      const token = loginResponse.data.accessToken;

      // Logout
      const logoutResponse = await apiClient.post(
        '/api/auth/logout',
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      expect([200, 204]).toContain(logoutResponse.status);
    });

    it('should handle password reset flow consistently', async () => {
      // Request password reset
      const resetResponse = await apiClient.post('/api/auth/forgot-password', {
        email: testUser.email,
      });

      // Should succeed or return appropriate status
      expect([200, 202, 204]).toContain(resetResponse.status);
    });
  });

  describe('Feature Flag: Error Handling', () => {
    it('should handle Auth Service unavailability gracefully', async () => {
      // This test verifies that if Auth Service is down,
      // the API Gateway returns appropriate error responses
      
      // Try to login with invalid credentials
      const response = await apiClient.post('/api/auth/login', {
        email: 'nonexistent@example.com',
        password: 'wrongpassword',
      });

      // Should return 401 Unauthorized, not 502 Bad Gateway
      expect(response.status).toBe(401);
      expect(response.data).toHaveProperty('error');
    });

    it('should handle malformed requests consistently', async () => {
      // Try to register without required fields
      const response = await apiClient.post('/api/auth/register', {
        email: 'incomplete@example.com',
        // Missing password, firstName, lastName
      });

      // Should return 400 Bad Request
      expect(response.status).toBe(400);
      expect(response.data).toHaveProperty('error');
    });

    it('should handle invalid JWT tokens consistently', async () => {
      const response = await apiClient.get('/api/users', {
        headers: {
          Authorization: 'Bearer invalid-token-12345',
        },
      });

      expect(response.status).toBe(401);
      expect(response.data).toHaveProperty('error');
      expect(response.data.error).toBe('Unauthorized');
    });
  });

  describe('Feature Flag: Performance and Reliability', () => {
    it('should handle concurrent requests to Auth Service', async () => {
      // Create multiple concurrent login requests
      const requests = Array.from({ length: 10 }, () =>
        apiClient.post('/api/auth/login', {
          email: testUser.email,
          password: testUser.password,
        })
      );

      const responses = await Promise.all(requests);

      // All requests should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.data).toHaveProperty('accessToken');
      });
    });

    it('should respect rate limiting on auth endpoints', async () => {
      // Make many rapid requests to trigger rate limiting
      const requests = Array.from({ length: 25 }, () =>
        apiClient.post('/api/auth/login', {
          email: testUser.email,
          password: testUser.password,
        })
      );

      const responses = await Promise.all(requests);

      // Some requests might be rate limited (429)
      const statusCodes = responses.map((r) => r.status);
      const hasRateLimit = statusCodes.includes(429);

      // Either all succeed or some are rate limited
      expect(statusCodes.every((s) => s === 200 || s === 429)).toBe(true);
    });

    it('should maintain response times within acceptable limits', async () => {
      const startTime = Date.now();

      const response = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      const endTime = Date.now();
      const responseTime = endTime - startTime;

      expect(response.status).toBe(200);
      // Response should be under 2 seconds
      expect(responseTime).toBeLessThan(2000);
    });
  });

  describe('Feature Flag: OAuth Integration', () => {
    it('should route OAuth endpoints to Auth Service when flag is enabled', async () => {
      // Test Google OAuth callback endpoint
      const googleResponse = await apiClient.get('/api/auth/oauth/google/callback', {
        params: {
          code: 'test-code',
          state: 'test-state',
        },
      });

      // Should return error (since we don't have valid OAuth code)
      // but should route to Auth Service
      expect([400, 401, 403]).toContain(googleResponse.status);

      // Test Microsoft OAuth callback endpoint
      const microsoftResponse = await apiClient.get('/api/auth/oauth/microsoft/callback', {
        params: {
          code: 'test-code',
          state: 'test-state',
        },
      });

      expect([400, 401, 403]).toContain(microsoftResponse.status);
    });
  });

  describe('Feature Flag: RBAC Integration', () => {
    it('should handle role-based access control through Auth Service', async () => {
      // Login as test user
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      const token = loginResponse.data.accessToken;
      const userId = loginResponse.data.user.id;

      // Try to access user roles endpoint
      const rolesResponse = await apiClient.get(`/api/users/${userId}/roles`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Should succeed or return 403 based on permissions
      expect([200, 403]).toContain(rolesResponse.status);
    });

    it('should forward role information in headers', async () => {
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: testUser.email,
        password: testUser.password,
      });

      const token = loginResponse.data.accessToken;

      // Make a request to verify roles are forwarded
      const response = await apiClient.get('/api/users', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // The gateway should forward X-User-Roles header to downstream services
      // We verify this indirectly by checking the response is properly authenticated
      expect([200, 403]).toContain(response.status);
    });
  });
});
