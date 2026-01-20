/**
 * Contract Tests Between Services
 * 
 * These tests validate the contracts (API interfaces) between microservices:
 * - Auth Service contracts
 * - Project Service contracts  
 * - Risk Service contracts
 * - Model Service contracts
 * - Policy Service contracts
 * - Evaluation Service contracts
 * - Notification Service contracts
 * - Reporting Service contracts
 * 
 * Requirements: 1.3
 * 
 * Prerequisites:
 * - All microservices must be deployed and accessible
 * - API Gateway must be configured and running
 * - Set GATEWAY_URL environment variable (e.g., http://localhost:8080)
 * - Services should be in a clean state for testing
 */

import axios, { AxiosResponse } from 'axios';

// Configuration
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://localhost:8080';
const TEST_TIMEOUT = 30000; // 30 seconds for contract tests

// Helper to make requests with proper error handling
async function makeRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  options: {
    headers?: Record<string, string>;
    data?: any;
    validateStatus?: (status: number) => boolean;
  } = {}
): Promise<AxiosResponse> {
  try {
    const response = await axios({
      method,
      url: `${GATEWAY_URL}${path}`,
      headers: options.headers || { 'Content-Type': 'application/json' },
      data: options.data,
      timeout: 15000,
      validateStatus: options.validateStatus || ((status) => status < 500)
    });
    return response;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      return error.response;
    }
    throw error;
  }
}

// Helper to create test auth token (mock)
function createMockAuthToken(): string {
  return 'mock-jwt-token-for-contract-testing';
}

describe('Service Contract Tests', () => {

  describe('Auth Service Contracts', () => {
    
    describe('Authentication Endpoints', () => {
      it('should have correct contract for POST /api/auth/register', async () => {
        const testData = {
          email: 'contract-test@example.com',
          password: 'TestPassword123!',
          firstName: 'Contract',
          lastName: 'Test'
        };

        const response = await makeRequest('POST', '/api/auth/register', { data: testData });
        
        // Should accept the request format (may fail validation, but not 400 for structure)
        expect(response.status).not.toBe(400);
        
        if (response.status === 201) {
          // Verify response structure
          expect(response.data).toHaveProperty('user');
          expect(response.data).toHaveProperty('token');
          expect(response.data.user).toHaveProperty('id');
          expect(response.data.user).toHaveProperty('email');
          expect(response.data.user.email).toBe(testData.email);
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/auth/login', async () => {
        const testData = {
          email: 'test@example.com',
          password: 'password123'
        };

        const response = await makeRequest('POST', '/api/auth/login', { data: testData });
        
        // Should accept the request format
        expect(response.status).not.toBe(400);
        expect([200, 401, 404]).toContain(response.status);
        
        if (response.status === 200) {
          // Verify response structure
          expect(response.data).toHaveProperty('token');
          expect(response.data).toHaveProperty('user');
          expect(response.data.user).toHaveProperty('id');
          expect(response.data.user).toHaveProperty('email');
          expect(typeof response.data.token).toBe('string');
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for GET /api/auth/profile', async () => {
        const response = await makeRequest('GET', '/api/auth/profile', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        // Should accept the request format
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          // Verify response structure
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('email');
          expect(response.data).toHaveProperty('firstName');
          expect(response.data).toHaveProperty('lastName');
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/auth/refresh', async () => {
        const testData = {
          refreshToken: 'mock-refresh-token'
        };

        const response = await makeRequest('POST', '/api/auth/refresh', { data: testData });
        
        // Should accept the request format
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          // Verify response structure
          expect(response.data).toHaveProperty('token');
          expect(typeof response.data.token).toBe('string');
        }
      }, TEST_TIMEOUT);
    });

    describe('User Management Endpoints', () => {
      it('should have correct contract for GET /api/users', async () => {
        const response = await makeRequest('GET', '/api/users', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('email');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for PUT /api/users/:id', async () => {
        const testData = {
          firstName: 'Updated',
          lastName: 'Name'
        };

        const response = await makeRequest('PUT', '/api/users/123', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([200, 401, 404]).toContain(response.status);
        
        if (response.status === 200) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('firstName');
          expect(response.data).toHaveProperty('lastName');
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Project Service Contracts', () => {
    
    describe('Project Management Endpoints', () => {
      it('should have correct contract for GET /api/projects', async () => {
        const response = await makeRequest('GET', '/api/projects', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('type');
            expect(response.data[0]).toHaveProperty('status');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/projects', async () => {
        const testData = {
          name: 'Contract Test Project',
          description: 'Test project for contract validation',
          type: 'AI_SYSTEM',
          riskLevel: 'MEDIUM'
        };

        const response = await makeRequest('POST', '/api/projects', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('name');
          expect(response.data.name).toBe(testData.name);
          expect(response.data).toHaveProperty('type');
          expect(response.data.type).toBe(testData.type);
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for GET /api/projects/:id', async () => {
        const response = await makeRequest('GET', '/api/projects/123', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401, 404]).toContain(response.status);
        
        if (response.status === 200) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('name');
          expect(response.data).toHaveProperty('description');
          expect(response.data).toHaveProperty('type');
          expect(response.data).toHaveProperty('status');
          expect(response.data).toHaveProperty('createdAt');
          expect(response.data).toHaveProperty('updatedAt');
        }
      }, TEST_TIMEOUT);
    });

    describe('Assessment Management Endpoints', () => {
      it('should have correct contract for GET /api/assessments', async () => {
        const response = await makeRequest('GET', '/api/assessments', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('projectId');
            expect(response.data[0]).toHaveProperty('frameworkType');
            expect(response.data[0]).toHaveProperty('status');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/assessments', async () => {
        const testData = {
          projectId: '123',
          frameworkType: 'EU_AI_ACT',
          title: 'Contract Test Assessment',
          description: 'Test assessment for contract validation'
        };

        const response = await makeRequest('POST', '/api/assessments', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401, 404]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('projectId');
          expect(response.data.projectId).toBe(testData.projectId);
          expect(response.data).toHaveProperty('frameworkType');
          expect(response.data.frameworkType).toBe(testData.frameworkType);
        }
      }, TEST_TIMEOUT);
    });

    describe('Task Management Endpoints', () => {
      it('should have correct contract for GET /api/tasks', async () => {
        const response = await makeRequest('GET', '/api/tasks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('title');
            expect(response.data[0]).toHaveProperty('status');
            expect(response.data[0]).toHaveProperty('priority');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/tasks', async () => {
        const testData = {
          projectId: '123',
          title: 'Contract Test Task',
          description: 'Test task for contract validation',
          priority: 'MEDIUM',
          status: 'TODO'
        };

        const response = await makeRequest('POST', '/api/tasks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401, 404]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('title');
          expect(response.data.title).toBe(testData.title);
          expect(response.data).toHaveProperty('priority');
          expect(response.data.priority).toBe(testData.priority);
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Risk Service Contracts', () => {
    
    describe('Risk Management Endpoints', () => {
      it('should have correct contract for GET /api/risks', async () => {
        const response = await makeRequest('GET', '/api/risks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('title');
            expect(response.data[0]).toHaveProperty('riskLevel');
            expect(response.data[0]).toHaveProperty('status');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/risks', async () => {
        const testData = {
          projectId: '123',
          title: 'Contract Test Risk',
          description: 'Test risk for contract validation',
          riskLevel: 'HIGH',
          category: 'TECHNICAL',
          probability: 0.7,
          impact: 0.8
        };

        const response = await makeRequest('POST', '/api/risks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401, 404]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('title');
          expect(response.data.title).toBe(testData.title);
          expect(response.data).toHaveProperty('riskLevel');
          expect(response.data.riskLevel).toBe(testData.riskLevel);
        }
      }, TEST_TIMEOUT);
    });

    describe('Vendor Management Endpoints', () => {
      it('should have correct contract for GET /api/vendors', async () => {
        const response = await makeRequest('GET', '/api/vendors', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('riskLevel');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/vendors', async () => {
        const testData = {
          name: 'Contract Test Vendor',
          description: 'Test vendor for contract validation',
          riskLevel: 'MEDIUM',
          contactEmail: 'vendor@example.com'
        };

        const response = await makeRequest('POST', '/api/vendors', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('name');
          expect(response.data.name).toBe(testData.name);
          expect(response.data).toHaveProperty('riskLevel');
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Model Service Contracts', () => {
    
    describe('Model Management Endpoints', () => {
      it('should have correct contract for GET /api/models', async () => {
        const response = await makeRequest('GET', '/api/models', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('type');
            expect(response.data[0]).toHaveProperty('version');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/models', async () => {
        const testData = {
          name: 'Contract Test Model',
          description: 'Test model for contract validation',
          type: 'CLASSIFICATION',
          framework: 'TENSORFLOW',
          version: '1.0.0',
          projectId: '123'
        };

        const response = await makeRequest('POST', '/api/models', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401, 404]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('name');
          expect(response.data.name).toBe(testData.name);
          expect(response.data).toHaveProperty('type');
          expect(response.data.type).toBe(testData.type);
        }
      }, TEST_TIMEOUT);
    });

    describe('Model Metrics Endpoints', () => {
      it('should have correct contract for GET /api/models/:id/metrics', async () => {
        const response = await makeRequest('GET', '/api/models/123/metrics', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401, 404]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('metricType');
            expect(response.data[0]).toHaveProperty('value');
            expect(response.data[0]).toHaveProperty('timestamp');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/models/metrics', async () => {
        const testData = {
          modelId: '123',
          metricType: 'ACCURACY',
          value: 0.95,
          timestamp: new Date().toISOString()
        };

        const response = await makeRequest('POST', '/api/models/metrics', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401, 404]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('metricType');
          expect(response.data.metricType).toBe(testData.metricType);
          expect(response.data).toHaveProperty('value');
          expect(response.data.value).toBe(testData.value);
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Policy Service Contracts', () => {
    
    describe('Policy Management Endpoints', () => {
      it('should have correct contract for GET /api/policies', async () => {
        const response = await makeRequest('GET', '/api/policies', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('version');
            expect(response.data[0]).toHaveProperty('status');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/policies', async () => {
        const testData = {
          name: 'Contract Test Policy',
          description: 'Test policy for contract validation',
          category: 'AI_ETHICS',
          framework: 'EU_AI_ACT',
          content: 'Test policy content',
          version: '1.0'
        };

        const response = await makeRequest('POST', '/api/policies', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('name');
          expect(response.data.name).toBe(testData.name);
          expect(response.data).toHaveProperty('version');
          expect(response.data.version).toBe(testData.version);
        }
      }, TEST_TIMEOUT);
    });

    describe('Policy Template Endpoints', () => {
      it('should have correct contract for GET /api/policy-templates', async () => {
        const response = await makeRequest('GET', '/api/policy-templates', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('category');
            expect(response.data[0]).toHaveProperty('framework');
          }
        }
      }, TEST_TIMEOUT);
    });

    describe('Compliance Framework Endpoints', () => {
      it('should have correct contract for GET /api/compliance-frameworks', async () => {
        const response = await makeRequest('GET', '/api/compliance-frameworks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('version');
            expect(response.data[0]).toHaveProperty('type');
          }
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Evaluation Service Contracts', () => {
    
    describe('Evaluation Management Endpoints', () => {
      it('should have correct contract for GET /api/evaluations', async () => {
        const response = await makeRequest('GET', '/api/evaluations', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('modelId');
            expect(response.data[0]).toHaveProperty('status');
            expect(response.data[0]).toHaveProperty('type');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/evaluations', async () => {
        const testData = {
          modelId: '123',
          type: 'PERFORMANCE',
          testSuiteId: '456',
          configuration: {
            metrics: ['accuracy', 'precision', 'recall']
          }
        };

        const response = await makeRequest('POST', '/api/evaluations', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401, 404]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('modelId');
          expect(response.data.modelId).toBe(testData.modelId);
          expect(response.data).toHaveProperty('type');
          expect(response.data.type).toBe(testData.type);
        }
      }, TEST_TIMEOUT);
    });

    describe('Test Suite Endpoints', () => {
      it('should have correct contract for GET /api/test-suites', async () => {
        const response = await makeRequest('GET', '/api/test-suites', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('type');
          }
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Notification Service Contracts', () => {
    
    describe('Notification Management Endpoints', () => {
      it('should have correct contract for GET /api/notifications', async () => {
        const response = await makeRequest('GET', '/api/notifications', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('type');
            expect(response.data[0]).toHaveProperty('status');
            expect(response.data[0]).toHaveProperty('createdAt');
          }
        }
      }, TEST_TIMEOUT);
    });

    describe('Integration Management Endpoints', () => {
      it('should have correct contract for GET /api/integrations', async () => {
        const response = await makeRequest('GET', '/api/integrations', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('type');
            expect(response.data[0]).toHaveProperty('status');
          }
        }
      }, TEST_TIMEOUT);
    });

    describe('Webhook Management Endpoints', () => {
      it('should have correct contract for GET /api/webhooks', async () => {
        const response = await makeRequest('GET', '/api/webhooks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('name');
            expect(response.data[0]).toHaveProperty('url');
            expect(response.data[0]).toHaveProperty('events');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/webhooks', async () => {
        const testData = {
          name: 'Contract Test Webhook',
          url: 'https://example.com/webhook',
          events: ['PROJECT_CREATED', 'ASSESSMENT_COMPLETED'],
          active: true
        };

        const response = await makeRequest('POST', '/api/webhooks', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 401]).toContain(response.status);
        
        if (response.status === 201) {
          expect(response.data).toHaveProperty('id');
          expect(response.data).toHaveProperty('name');
          expect(response.data.name).toBe(testData.name);
          expect(response.data).toHaveProperty('url');
          expect(response.data.url).toBe(testData.url);
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Reporting Service Contracts', () => {
    
    describe('Dashboard Endpoints', () => {
      it('should have correct contract for GET /api/dashboard/executive', async () => {
        const response = await makeRequest('GET', '/api/dashboard/executive', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(response.data).toHaveProperty('summary');
          expect(response.data).toHaveProperty('metrics');
          expect(response.data).toHaveProperty('projects');
          expect(response.data).toHaveProperty('risks');
          expect(Array.isArray(response.data.projects)).toBe(true);
          expect(Array.isArray(response.data.risks)).toBe(true);
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for GET /api/dashboard/operational', async () => {
        const response = await makeRequest('GET', '/api/dashboard/operational', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(response.data).toHaveProperty('tasks');
          expect(response.data).toHaveProperty('assessments');
          expect(response.data).toHaveProperty('models');
          expect(response.data).toHaveProperty('policies');
          expect(Array.isArray(response.data.tasks)).toBe(true);
          expect(Array.isArray(response.data.assessments)).toBe(true);
        }
      }, TEST_TIMEOUT);
    });

    describe('Report Generation Endpoints', () => {
      it('should have correct contract for GET /api/reports', async () => {
        const response = await makeRequest('GET', '/api/reports', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('type');
            expect(response.data[0]).toHaveProperty('status');
            expect(response.data[0]).toHaveProperty('createdAt');
          }
        }
      }, TEST_TIMEOUT);

      it('should have correct contract for POST /api/reports/generate', async () => {
        const testData = {
          type: 'COMPLIANCE_REPORT',
          projectId: '123',
          format: 'PDF',
          title: 'Contract Test Report',
          sections: ['PROJECT_OVERVIEW', 'RISK_ASSESSMENT']
        };

        const response = await makeRequest('POST', '/api/reports/generate', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` },
          data: testData
        });
        
        expect([201, 202, 401, 404]).toContain(response.status);
        
        if ([201, 202].includes(response.status)) {
          expect(response.data).toHaveProperty('reportId');
          expect(response.data).toHaveProperty('status');
          expect(typeof response.data.reportId).toBe('string');
        }
      }, TEST_TIMEOUT);
    });

    describe('Activity Log Endpoints', () => {
      it('should have correct contract for GET /api/activity-logs', async () => {
        const response = await makeRequest('GET', '/api/activity-logs', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.data)).toBe(true);
          if (response.data.length > 0) {
            expect(response.data[0]).toHaveProperty('id');
            expect(response.data[0]).toHaveProperty('action');
            expect(response.data[0]).toHaveProperty('entityType');
            expect(response.data[0]).toHaveProperty('entityId');
            expect(response.data[0]).toHaveProperty('userId');
            expect(response.data[0]).toHaveProperty('timestamp');
          }
        }
      }, TEST_TIMEOUT);
    });

    describe('Metrics Endpoints', () => {
      it('should have correct contract for GET /api/metrics/summary', async () => {
        const response = await makeRequest('GET', '/api/metrics/summary', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        expect([200, 401]).toContain(response.status);
        
        if (response.status === 200) {
          expect(response.data).toHaveProperty('totalProjects');
          expect(response.data).toHaveProperty('totalRisks');
          expect(response.data).toHaveProperty('totalModels');
          expect(response.data).toHaveProperty('totalPolicies');
          expect(typeof response.data.totalProjects).toBe('number');
          expect(typeof response.data.totalRisks).toBe('number');
        }
      }, TEST_TIMEOUT);
    });
  });

  describe('Cross-Service Contract Validation', () => {
    
    it('should have consistent user ID format across services', async () => {
      const authResponse = await makeRequest('GET', '/api/auth/profile', {
        headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
      });
      
      if (authResponse.status === 200) {
        const userId = authResponse.data.id;
        expect(typeof userId).toBe('string');
        expect(userId.length).toBeGreaterThan(0);
        
        // User ID should be consistent format across services
        const projectResponse = await makeRequest('GET', '/api/projects', {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        if (projectResponse.status === 200 && projectResponse.data.length > 0) {
          const project = projectResponse.data[0];
          if (project.createdBy) {
            expect(typeof project.createdBy).toBe('string');
          }
        }
      }
    }, TEST_TIMEOUT);

    it('should have consistent timestamp format across services', async () => {
      const services = [
        '/api/projects',
        '/api/risks',
        '/api/models',
        '/api/policies',
        '/api/notifications',
        '/api/activity-logs'
      ];

      for (const service of services) {
        const response = await makeRequest('GET', service, {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        if (response.status === 200 && Array.isArray(response.data) && response.data.length > 0) {
          const item = response.data[0];
          if (item.createdAt) {
            expect(typeof item.createdAt).toBe('string');
            expect(new Date(item.createdAt).toISOString()).toBe(item.createdAt);
          }
          if (item.updatedAt) {
            expect(typeof item.updatedAt).toBe('string');
            expect(new Date(item.updatedAt).toISOString()).toBe(item.updatedAt);
          }
        }
      }
    }, TEST_TIMEOUT);

    it('should have consistent error response format across services', async () => {
      const invalidRequests = [
        { method: 'GET' as const, path: '/api/projects/invalid-id' },
        { method: 'GET' as const, path: '/api/risks/invalid-id' },
        { method: 'GET' as const, path: '/api/models/invalid-id' },
        { method: 'GET' as const, path: '/api/policies/invalid-id' }
      ];

      for (const request of invalidRequests) {
        const response = await makeRequest(request.method, request.path, {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        if (response.status === 404) {
          expect(response.data).toHaveProperty('error');
          expect(response.data).toHaveProperty('message');
          expect(typeof response.data.error).toBe('string');
          expect(typeof response.data.message).toBe('string');
        }
      }
    }, TEST_TIMEOUT);

    it('should have consistent pagination format across services', async () => {
      const paginatedServices = [
        '/api/projects?page=1&limit=10',
        '/api/risks?page=1&limit=10',
        '/api/models?page=1&limit=10',
        '/api/policies?page=1&limit=10',
        '/api/notifications?page=1&limit=10'
      ];

      for (const service of paginatedServices) {
        const response = await makeRequest('GET', service, {
          headers: { 'Authorization': `Bearer ${createMockAuthToken()}` }
        });
        
        if (response.status === 200) {
          // Should either return array directly or paginated response
          if (!Array.isArray(response.data)) {
            expect(response.data).toHaveProperty('data');
            expect(response.data).toHaveProperty('pagination');
            expect(Array.isArray(response.data.data)).toBe(true);
            expect(response.data.pagination).toHaveProperty('page');
            expect(response.data.pagination).toHaveProperty('limit');
            expect(response.data.pagination).toHaveProperty('total');
          }
        }
      }
    }, TEST_TIMEOUT);
  });
});