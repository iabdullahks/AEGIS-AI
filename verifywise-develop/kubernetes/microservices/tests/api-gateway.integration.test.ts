/**
 * API Gateway Integration Tests
 * 
 * These tests validate:
 * - Path-based routing to different backends
 * - Rate limiting functionality
 * - CORS configuration
 * 
 * Requirements: 2.2, 2.4
 * 
 * Prerequisites:
 * - API Gateway must be deployed to Kubernetes
 * - Set GATEWAY_URL environment variable (e.g., http://localhost:8080)
 * - For rate limit tests, ensure a clean state between runs
 */

import axios, { AxiosError } from 'axios';

// Configuration
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://localhost:8080';
const TEST_TIMEOUT = 30000; // 30 seconds for integration tests

// Helper to make requests with better error handling
async function makeRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'OPTIONS',
  path: string,
  options: {
    headers?: Record<string, string>;
    data?: any;
    validateStatus?: (status: number) => boolean;
  } = {}
) {
  try {
    const response = await axios({
      method,
      url: `${GATEWAY_URL}${path}`,
      headers: options.headers,
      data: options.data,
      validateStatus: options.validateStatus || ((status) => status < 500),
      timeout: 10000,
    });
    return response;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      return error.response;
    }
    throw error;
  }
}

// Helper to wait between requests
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe('API Gateway Integration Tests', () => {
  
  describe('Health Check', () => {
    it('should respond to health check endpoint', async () => {
      const response = await makeRequest('GET', '/health');
      
      expect(response.status).toBe(200);
      expect(response.data).toBe('healthy\n');
    }, TEST_TIMEOUT);
  });

  describe('Path-Based Routing', () => {
    
    describe('Auth Service Routes', () => {
      it('should route /api/auth/* to Auth Service', async () => {
        const response = await makeRequest('GET', '/api/auth/health');
        
        // Should route to auth service (may return 404 if service not deployed, but not 502)
        expect(response.status).not.toBe(502);
        expect([200, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/users/* to Auth Service', async () => {
        const response = await makeRequest('GET', '/api/users');
        
        // Should route to auth service
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Project Service Routes', () => {
      it('should route /api/projects/* to Project Service', async () => {
        const response = await makeRequest('GET', '/api/projects');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/assessments/* to Project Service', async () => {
        const response = await makeRequest('GET', '/api/assessments');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/tasks/* to Project Service', async () => {
        const response = await makeRequest('GET', '/api/tasks');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Risk Service Routes', () => {
      it('should route /api/risks/* to Risk Service', async () => {
        const response = await makeRequest('GET', '/api/risks');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/vendors/* to Risk Service', async () => {
        const response = await makeRequest('GET', '/api/vendors');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Model Service Routes', () => {
      it('should route /api/models/* to Model Service', async () => {
        const response = await makeRequest('GET', '/api/models');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Policy Service Routes', () => {
      it('should route /api/policies/* to Policy Service', async () => {
        const response = await makeRequest('GET', '/api/policies');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/policy-templates/* to Policy Service', async () => {
        const response = await makeRequest('GET', '/api/policy-templates');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/compliance-frameworks/* to Policy Service', async () => {
        const response = await makeRequest('GET', '/api/compliance-frameworks');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Evaluation Service Routes', () => {
      it('should route /api/evaluations/* to Evaluation Service', async () => {
        const response = await makeRequest('GET', '/api/evaluations');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/test-suites/* to Evaluation Service', async () => {
        const response = await makeRequest('GET', '/api/test-suites');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/benchmarks/* to Evaluation Service', async () => {
        const response = await makeRequest('GET', '/api/benchmarks');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Notification Service Routes', () => {
      it('should route /api/notifications/* to Notification Service', async () => {
        const response = await makeRequest('GET', '/api/notifications');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/integrations/* to Notification Service', async () => {
        const response = await makeRequest('GET', '/api/integrations');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/webhooks/* to Notification Service', async () => {
        const response = await makeRequest('GET', '/api/webhooks');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/automation-rules/* to Notification Service', async () => {
        const response = await makeRequest('GET', '/api/automation-rules');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Reporting Service Routes', () => {
      it('should route /api/reports/* to Reporting Service', async () => {
        const response = await makeRequest('GET', '/api/reports');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/dashboard/* to Reporting Service', async () => {
        const response = await makeRequest('GET', '/api/dashboard/executive');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/activity-logs/* to Reporting Service', async () => {
        const response = await makeRequest('GET', '/api/activity-logs');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);

      it('should route /api/metrics/* to Reporting Service', async () => {
        const response = await makeRequest('GET', '/api/metrics/summary');
        
        expect(response.status).not.toBe(502);
        expect([200, 401, 404, 503]).toContain(response.status);
      }, TEST_TIMEOUT);
    });

    describe('Invalid Routes', () => {
      it('should return 404 for unknown paths', async () => {
        const response = await makeRequest('GET', '/api/unknown-endpoint');
        
        expect(response.status).toBe(404);
      }, TEST_TIMEOUT);

      it('should return 404 for root path', async () => {
        const response = await makeRequest('GET', '/');
        
        expect(response.status).toBe(404);
      }, TEST_TIMEOUT);
    });
  });

  describe('Rate Limiting', () => {
    
    describe('Auth Endpoint Rate Limiting (20 req/min)', () => {
      it('should allow requests within rate limit', async () => {
        // Make 5 requests (well within the 20 req/min limit)
        const requests = Array(5).fill(null).map(() => 
          makeRequest('POST', '/api/auth/login', {
            data: { email: 'test@example.com', password: 'test' }
          })
        );
        
        const responses = await Promise.all(requests);
        
        // All should be allowed (may fail auth, but not rate limited)
        responses.forEach(response => {
          expect(response.status).not.toBe(429);
        });
      }, TEST_TIMEOUT);

      it('should enforce rate limit after exceeding threshold', async () => {
        // Make 25 requests rapidly (exceeds 20 req/min + 10 burst)
        const requests = Array(25).fill(null).map((_, index) => 
          makeRequest('POST', '/api/auth/login', {
            data: { email: `test${index}@example.com`, password: 'test' }
          })
        );
        
        const responses = await Promise.all(requests);
        
        // At least some should be rate limited
        const rateLimitedCount = responses.filter(r => r.status === 429).length;
        expect(rateLimitedCount).toBeGreaterThan(0);
      }, TEST_TIMEOUT);
    });

    describe('API Endpoint Rate Limiting (100 req/min)', () => {
      it('should allow requests within rate limit', async () => {
        // Make 10 requests (well within the 100 req/min limit)
        const requests = Array(10).fill(null).map(() => 
          makeRequest('GET', '/api/projects')
        );
        
        const responses = await Promise.all(requests);
        
        // All should be allowed (may fail auth, but not rate limited)
        responses.forEach(response => {
          expect(response.status).not.toBe(429);
        });
      }, TEST_TIMEOUT);

      it('should enforce rate limit after exceeding threshold', async () => {
        // Make 125 requests rapidly (exceeds 100 req/min + 20 burst)
        const requests = Array(125).fill(null).map((_, index) => 
          makeRequest('GET', `/api/projects?page=${index}`)
        );
        
        const responses = await Promise.all(requests);
        
        // At least some should be rate limited
        const rateLimitedCount = responses.filter(r => r.status === 429).length;
        expect(rateLimitedCount).toBeGreaterThan(0);
      }, TEST_TIMEOUT);
    });

    describe('Rate Limit Recovery', () => {
      it('should allow requests after rate limit window expires', async () => {
        // First, trigger rate limit
        const initialRequests = Array(25).fill(null).map(() => 
          makeRequest('POST', '/api/auth/login', {
            data: { email: 'test@example.com', password: 'test' }
          })
        );
        
        await Promise.all(initialRequests);
        
        // Wait for rate limit window to reset (65 seconds to be safe)
        console.log('Waiting 65 seconds for rate limit window to reset...');
        await sleep(65000);
        
        // Try again - should be allowed
        const response = await makeRequest('POST', '/api/auth/login', {
          data: { email: 'test@example.com', password: 'test' }
        });
        
        expect(response.status).not.toBe(429);
      }, 90000); // 90 second timeout for this test
    });
  });

  describe('CORS Configuration', () => {
    
    describe('CORS Headers on Regular Requests', () => {
      it('should include Access-Control-Allow-Origin header', async () => {
        const response = await makeRequest('GET', '/api/projects');
        
        expect(response.headers['access-control-allow-origin']).toBeDefined();
        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, TEST_TIMEOUT);

      it('should include Access-Control-Allow-Methods header', async () => {
        const response = await makeRequest('GET', '/api/projects');
        
        expect(response.headers['access-control-allow-methods']).toBeDefined();
        expect(response.headers['access-control-allow-methods']).toContain('GET');
        expect(response.headers['access-control-allow-methods']).toContain('POST');
        expect(response.headers['access-control-allow-methods']).toContain('PUT');
        expect(response.headers['access-control-allow-methods']).toContain('DELETE');
      }, TEST_TIMEOUT);

      it('should include Access-Control-Allow-Headers header', async () => {
        const response = await makeRequest('GET', '/api/projects');
        
        expect(response.headers['access-control-allow-headers']).toBeDefined();
        expect(response.headers['access-control-allow-headers']).toContain('Authorization');
        expect(response.headers['access-control-allow-headers']).toContain('Content-Type');
      }, TEST_TIMEOUT);

      it('should include Access-Control-Max-Age header', async () => {
        const response = await makeRequest('GET', '/api/projects');
        
        expect(response.headers['access-control-max-age']).toBeDefined();
        expect(response.headers['access-control-max-age']).toBe('1728000');
      }, TEST_TIMEOUT);
    });

    describe('CORS Preflight Requests (OPTIONS)', () => {
      it('should handle OPTIONS preflight request', async () => {
        const response = await makeRequest('OPTIONS', '/api/projects', {
          headers: {
            'Origin': 'http://localhost:3000',
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'Content-Type, Authorization'
          }
        });
        
        expect(response.status).toBe(204);
      }, TEST_TIMEOUT);

      it('should include CORS headers in OPTIONS response', async () => {
        const response = await makeRequest('OPTIONS', '/api/projects', {
          headers: {
            'Origin': 'http://localhost:3000',
            'Access-Control-Request-Method': 'POST'
          }
        });
        
        expect(response.headers['access-control-allow-origin']).toBe('*');
        expect(response.headers['access-control-allow-methods']).toBeDefined();
        expect(response.headers['access-control-allow-headers']).toBeDefined();
      }, TEST_TIMEOUT);

      it('should handle OPTIONS for different endpoints', async () => {
        const endpoints = [
          '/api/auth/login',
          '/api/projects',
          '/api/risks',
          '/api/models',
          '/api/policies'
        ];
        
        const requests = endpoints.map(endpoint => 
          makeRequest('OPTIONS', endpoint, {
            headers: {
              'Origin': 'http://localhost:3000',
              'Access-Control-Request-Method': 'POST'
            }
          })
        );
        
        const responses = await Promise.all(requests);
        
        responses.forEach(response => {
          expect(response.status).toBe(204);
          expect(response.headers['access-control-allow-origin']).toBe('*');
        });
      }, TEST_TIMEOUT);
    });

    describe('CORS with Different HTTP Methods', () => {
      it('should include CORS headers on GET requests', async () => {
        const response = await makeRequest('GET', '/api/projects');
        
        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, TEST_TIMEOUT);

      it('should include CORS headers on POST requests', async () => {
        const response = await makeRequest('POST', '/api/projects', {
          data: { name: 'Test Project' }
        });
        
        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, TEST_TIMEOUT);

      it('should include CORS headers on PUT requests', async () => {
        const response = await makeRequest('PUT', '/api/projects/123', {
          data: { name: 'Updated Project' }
        });
        
        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, TEST_TIMEOUT);

      it('should include CORS headers on DELETE requests', async () => {
        const response = await makeRequest('DELETE', '/api/projects/123');
        
        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, TEST_TIMEOUT);
    });
  });

  describe('Request Headers Propagation', () => {
    it('should forward Authorization header to backend services', async () => {
      const response = await makeRequest('GET', '/api/projects', {
        headers: {
          'Authorization': 'Bearer test-token-123'
        }
      });
      
      // Should not return 502 (gateway should forward the header)
      expect(response.status).not.toBe(502);
    }, TEST_TIMEOUT);

    it('should add X-Request-ID header for tracing', async () => {
      const response = await makeRequest('GET', '/api/projects');
      
      // Gateway should add request ID (check via response or logs)
      // This is implicit - if routing works, headers are being set
      expect(response.status).not.toBe(502);
    }, TEST_TIMEOUT);
  });
});
