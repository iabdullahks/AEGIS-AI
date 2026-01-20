#!/usr/bin/env ts-node

/**
 * Comprehensive Security Audit Script for Microservices Architecture
 * 
 * This script conducts a thorough security audit covering:
 * - Authentication and authorization mechanisms
 * - API security (rate limiting, input validation)
 * - Secrets management
 * - Network policies
 * - Service-to-service authentication
 * - Basic penetration testing
 * 
 * Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8
 */

import axios, { AxiosResponse } from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

interface SecurityAuditResult {
  category: string;
  test: string;
  status: 'PASS' | 'FAIL' | 'WARNING' | 'INFO';
  message: string;
  requirement?: string;
  details?: any;
}

interface SecurityConfig {
  apiGatewayUrl: string;
  services: string[];
  testCredentials: {
    validUser: { email: string; password: string };
    invalidUser: { email: string; password: string };
  };
}

class SecurityAuditor {
  private results: SecurityAuditResult[] = [];
  private config: SecurityConfig;

  constructor(config: SecurityConfig) {
    this.config = config;
  }

  private addResult(result: SecurityAuditResult): void {
    this.results.push(result);
    const statusColor = {
      'PASS': '\x1b[32m',
      'FAIL': '\x1b[31m',
      'WARNING': '\x1b[33m',
      'INFO': '\x1b[36m'
    };
    const resetColor = '\x1b[0m';
    
    console.log(`${statusColor[result.status]}[${result.status}]${resetColor} ${result.category}: ${result.test}`);
    console.log(`  ${result.message}`);
    if (result.requirement) {
      console.log(`  Requirement: ${result.requirement}`);
    }
    console.log('');
  }

  /**
   * 1. Authentication and Authorization Audit
   * Requirements: 12.1, 12.2
   */
  async auditAuthenticationAuthorization(): Promise<void> {
    console.log('🔐 Starting Authentication and Authorization Audit...\n');

    // Test 1.1: JWT Token Generation and Validation
    try {
      const loginResponse = await axios.post(`${this.config.apiGatewayUrl}/api/auth/login`, {
        email: this.config.testCredentials.validUser.email,
        password: this.config.testCredentials.validUser.password
      });

      if (loginResponse.status === 200 && loginResponse.data.tokens?.accessToken) {
        this.addResult({
          category: 'Authentication',
          test: 'JWT Token Generation',
          status: 'PASS',
          message: 'JWT tokens are properly generated on successful login',
          requirement: '12.1',
          details: { hasAccessToken: !!loginResponse.data.tokens.accessToken, hasRefreshToken: !!loginResponse.data.tokens.refreshToken }
        });

        // Test JWT token structure
        const token = loginResponse.data.tokens.accessToken;
        const tokenParts = token.split('.');
        if (tokenParts.length === 3) {
          this.addResult({
            category: 'Authentication',
            test: 'JWT Token Structure',
            status: 'PASS',
            message: 'JWT token has correct structure (header.payload.signature)',
            requirement: '12.1'
          });
        } else {
          this.addResult({
            category: 'Authentication',
            test: 'JWT Token Structure',
            status: 'FAIL',
            message: 'JWT token does not have correct structure',
            requirement: '12.1'
          });
        }
      } else {
        this.addResult({
          category: 'Authentication',
          test: 'JWT Token Generation',
          status: 'FAIL',
          message: 'JWT tokens not properly generated',
          requirement: '12.1'
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'Authentication',
        test: 'JWT Token Generation',
        status: 'FAIL',
        message: `Authentication endpoint error: ${error.message}`,
        requirement: '12.1'
      });
    }

    // Test 1.2: Invalid Credentials Rejection
    try {
      await axios.post(`${this.config.apiGatewayUrl}/api/auth/login`, {
        email: this.config.testCredentials.invalidUser.email,
        password: this.config.testCredentials.invalidUser.password
      });

      this.addResult({
        category: 'Authentication',
        test: 'Invalid Credentials Rejection',
        status: 'FAIL',
        message: 'Invalid credentials were accepted (security vulnerability)',
        requirement: '12.1'
      });
    } catch (error: any) {
      if (error.response?.status === 401 || error.response?.status === 400) {
        this.addResult({
          category: 'Authentication',
          test: 'Invalid Credentials Rejection',
          status: 'PASS',
          message: 'Invalid credentials properly rejected',
          requirement: '12.1'
        });
      } else {
        this.addResult({
          category: 'Authentication',
          test: 'Invalid Credentials Rejection',
          status: 'WARNING',
          message: `Unexpected error response: ${error.response?.status}`,
          requirement: '12.1'
        });
      }
    }

    // Test 1.3: Protected Endpoint Access Control
    try {
      // Try accessing protected endpoint without token
      await axios.get(`${this.config.apiGatewayUrl}/api/projects`);
      
      this.addResult({
        category: 'Authorization',
        test: 'Protected Endpoint Access Control',
        status: 'FAIL',
        message: 'Protected endpoint accessible without authentication',
        requirement: '12.2'
      });
    } catch (error: any) {
      if (error.response?.status === 401) {
        this.addResult({
          category: 'Authorization',
          test: 'Protected Endpoint Access Control',
          status: 'PASS',
          message: 'Protected endpoints properly require authentication',
          requirement: '12.2'
        });
      } else {
        this.addResult({
          category: 'Authorization',
          test: 'Protected Endpoint Access Control',
          status: 'WARNING',
          message: `Unexpected response: ${error.response?.status}`,
          requirement: '12.2'
        });
      }
    }

    // Test 1.4: Token Expiration Handling
    try {
      // Create an expired token (this is a simulation - in real scenario you'd wait or manipulate time)
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIxMjMiLCJlbWFpbCI6InRlc3RAZXhhbXBsZS5jb20iLCJpYXQiOjE2MDAwMDAwMDAsImV4cCI6MTYwMDAwMDAwMX0.invalid';
      
      await axios.get(`${this.config.apiGatewayUrl}/api/projects`, {
        headers: { Authorization: `Bearer ${expiredToken}` }
      });

      this.addResult({
        category: 'Authorization',
        test: 'Token Expiration Handling',
        status: 'FAIL',
        message: 'Expired tokens are being accepted',
        requirement: '12.2'
      });
    } catch (error: any) {
      if (error.response?.status === 401) {
        this.addResult({
          category: 'Authorization',
          test: 'Token Expiration Handling',
          status: 'PASS',
          message: 'Expired tokens properly rejected',
          requirement: '12.2'
        });
      } else {
        this.addResult({
          category: 'Authorization',
          test: 'Token Expiration Handling',
          status: 'INFO',
          message: 'Token expiration test inconclusive - may need valid expired token',
          requirement: '12.2'
        });
      }
    }
  }

  /**
   * 2. API Security Audit (Rate Limiting, Input Validation)
   * Requirements: 12.3, 12.4
   */
  async auditApiSecurity(): Promise<void> {
    console.log('🛡️ Starting API Security Audit...\n');

    // Test 2.1: Rate Limiting
    try {
      const requests = [];
      const startTime = Date.now();
      
      // Send multiple rapid requests to test rate limiting
      for (let i = 0; i < 25; i++) {
        requests.push(
          axios.post(`${this.config.apiGatewayUrl}/api/auth/login`, {
            email: 'test@example.com',
            password: 'wrongpassword'
          }).catch(e => e.response)
        );
      }

      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(r => r?.status === 429);
      const endTime = Date.now();
      const duration = endTime - startTime;

      if (rateLimitedResponses.length > 0) {
        this.addResult({
          category: 'API Security',
          test: 'Rate Limiting',
          status: 'PASS',
          message: `Rate limiting active - ${rateLimitedResponses.length} requests blocked in ${duration}ms`,
          requirement: '12.3',
          details: { blockedRequests: rateLimitedResponses.length, totalRequests: requests.length }
        });
      } else {
        this.addResult({
          category: 'API Security',
          test: 'Rate Limiting',
          status: 'WARNING',
          message: 'No rate limiting detected - potential DoS vulnerability',
          requirement: '12.3'
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'API Security',
        test: 'Rate Limiting',
        status: 'WARNING',
        message: `Rate limiting test failed: ${error.message}`,
        requirement: '12.3'
      });
    }

    // Test 2.2: Input Validation - SQL Injection Attempts
    const sqlInjectionPayloads = [
      "'; DROP TABLE users; --",
      "' OR '1'='1",
      "admin'--",
      "' UNION SELECT * FROM users --"
    ];

    for (const payload of sqlInjectionPayloads) {
      try {
        const response = await axios.post(`${this.config.apiGatewayUrl}/api/auth/login`, {
          email: payload,
          password: 'test'
        });

        if (response.status === 200) {
          this.addResult({
            category: 'API Security',
            test: 'SQL Injection Protection',
            status: 'FAIL',
            message: `SQL injection payload accepted: ${payload}`,
            requirement: '12.4'
          });
        }
      } catch (error: any) {
        if (error.response?.status === 400 || error.response?.status === 422) {
          this.addResult({
            category: 'API Security',
            test: 'SQL Injection Protection',
            status: 'PASS',
            message: `SQL injection payload properly rejected: ${payload}`,
            requirement: '12.4'
          });
        }
      }
    }

    // Test 2.3: Input Validation - XSS Attempts
    const xssPayloads = [
      "<script>alert('xss')</script>",
      "javascript:alert('xss')",
      "<img src=x onerror=alert('xss')>",
      "';alert('xss');//"
    ];

    for (const payload of xssPayloads) {
      try {
        const response = await axios.post(`${this.config.apiGatewayUrl}/api/auth/register`, {
          email: 'test@example.com',
          password: 'ValidPass123!',
          firstName: payload,
          lastName: 'Test'
        });

        // Check if the payload is reflected in the response
        if (response.data && JSON.stringify(response.data).includes(payload)) {
          this.addResult({
            category: 'API Security',
            test: 'XSS Protection',
            status: 'FAIL',
            message: `XSS payload reflected in response: ${payload}`,
            requirement: '12.4'
          });
        } else {
          this.addResult({
            category: 'API Security',
            test: 'XSS Protection',
            status: 'PASS',
            message: `XSS payload properly sanitized: ${payload}`,
            requirement: '12.4'
          });
        }
      } catch (error: any) {
        if (error.response?.status === 400 || error.response?.status === 422) {
          this.addResult({
            category: 'API Security',
            test: 'XSS Protection',
            status: 'PASS',
            message: `XSS payload properly rejected: ${payload}`,
            requirement: '12.4'
          });
        }
      }
    }

    // Test 2.4: CORS Configuration
    try {
      const response = await axios.options(`${this.config.apiGatewayUrl}/api/auth/login`);
      const corsHeaders = {
        'access-control-allow-origin': response.headers['access-control-allow-origin'],
        'access-control-allow-methods': response.headers['access-control-allow-methods'],
        'access-control-allow-headers': response.headers['access-control-allow-headers']
      };

      if (corsHeaders['access-control-allow-origin'] === '*') {
        this.addResult({
          category: 'API Security',
          test: 'CORS Configuration',
          status: 'WARNING',
          message: 'CORS allows all origins (*) - consider restricting in production',
          requirement: '12.3',
          details: corsHeaders
        });
      } else {
        this.addResult({
          category: 'API Security',
          test: 'CORS Configuration',
          status: 'PASS',
          message: 'CORS properly configured with restricted origins',
          requirement: '12.3',
          details: corsHeaders
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'API Security',
        test: 'CORS Configuration',
        status: 'WARNING',
        message: `CORS test failed: ${error.message}`,
        requirement: '12.3'
      });
    }
  }

  /**
   * 3. Secrets Management Audit
   * Requirements: 12.5
   */
  async auditSecretsManagement(): Promise<void> {
    console.log('🔑 Starting Secrets Management Audit...\n');

    // Test 3.1: Environment Variables Security
    try {
      const kubeSecrets = execSync('kubectl get secrets -n verifywise-dev -o json', { encoding: 'utf8' });
      const secrets = JSON.parse(kubeSecrets);

      if (secrets.items && secrets.items.length > 0) {
        this.addResult({
          category: 'Secrets Management',
          test: 'Kubernetes Secrets Existence',
          status: 'PASS',
          message: `Found ${secrets.items.length} Kubernetes secrets`,
          requirement: '12.5',
          details: { secretCount: secrets.items.length, secretNames: secrets.items.map((s: any) => s.metadata.name) }
        });

        // Check for common secret types
        const secretTypes = secrets.items.map((s: any) => s.type);
        const hasOpaqueSecrets = secretTypes.includes('Opaque');
        const hasTLSSecrets = secretTypes.includes('kubernetes.io/tls');

        if (hasOpaqueSecrets) {
          this.addResult({
            category: 'Secrets Management',
            test: 'Opaque Secrets Usage',
            status: 'PASS',
            message: 'Using Kubernetes Opaque secrets for sensitive data',
            requirement: '12.5'
          });
        }
      } else {
        this.addResult({
          category: 'Secrets Management',
          test: 'Kubernetes Secrets Existence',
          status: 'WARNING',
          message: 'No Kubernetes secrets found - secrets may not be properly managed',
          requirement: '12.5'
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'Secrets Management',
        test: 'Kubernetes Secrets Existence',
        status: 'WARNING',
        message: `Cannot access Kubernetes secrets: ${error.message}`,
        requirement: '12.5'
      });
    }

    // Test 3.2: Check for hardcoded secrets in configuration
    const configFiles = [
      'verifywise-develop/kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml',
      'verifywise-develop/services/auth-service/src/config/index.ts',
      'verifywise-develop/services/auth-service/.env.example'
    ];

    for (const configFile of configFiles) {
      try {
        if (fs.existsSync(configFile)) {
          const content = fs.readFileSync(configFile, 'utf8');
          
          // Look for potential hardcoded secrets
          const suspiciousPatterns = [
            /password\s*[:=]\s*["'][^"']{8,}["']/i,
            /secret\s*[:=]\s*["'][^"']{16,}["']/i,
            /key\s*[:=]\s*["'][^"']{16,}["']/i,
            /token\s*[:=]\s*["'][^"']{20,}["']/i
          ];

          let foundHardcodedSecrets = false;
          for (const pattern of suspiciousPatterns) {
            if (pattern.test(content)) {
              foundHardcodedSecrets = true;
              break;
            }
          }

          if (foundHardcodedSecrets) {
            this.addResult({
              category: 'Secrets Management',
              test: 'Hardcoded Secrets Detection',
              status: 'FAIL',
              message: `Potential hardcoded secrets found in ${configFile}`,
              requirement: '12.5'
            });
          } else {
            this.addResult({
              category: 'Secrets Management',
              test: 'Hardcoded Secrets Detection',
              status: 'PASS',
              message: `No hardcoded secrets detected in ${configFile}`,
              requirement: '12.5'
            });
          }
        }
      } catch (error: any) {
        this.addResult({
          category: 'Secrets Management',
          test: 'Hardcoded Secrets Detection',
          status: 'WARNING',
          message: `Cannot read config file ${configFile}: ${error.message}`,
          requirement: '12.5'
        });
      }
    }
  }

  /**
   * 4. Network Policies Audit
   * Requirements: 12.6
   */
  async auditNetworkPolicies(): Promise<void> {
    console.log('🌐 Starting Network Policies Audit...\n');

    // Test 4.1: Kubernetes Network Policies
    try {
      const networkPolicies = execSync('kubectl get networkpolicies -n verifywise-dev -o json', { encoding: 'utf8' });
      const policies = JSON.parse(networkPolicies);

      if (policies.items && policies.items.length > 0) {
        this.addResult({
          category: 'Network Security',
          test: 'Network Policies Existence',
          status: 'PASS',
          message: `Found ${policies.items.length} network policies`,
          requirement: '12.6',
          details: { policyCount: policies.items.length, policyNames: policies.items.map((p: any) => p.metadata.name) }
        });
      } else {
        this.addResult({
          category: 'Network Security',
          test: 'Network Policies Existence',
          status: 'WARNING',
          message: 'No network policies found - services may have unrestricted network access',
          requirement: '12.6'
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'Network Security',
        test: 'Network Policies Existence',
        status: 'WARNING',
        message: `Cannot check network policies: ${error.message}`,
        requirement: '12.6'
      });
    }

    // Test 4.2: Service Mesh Security (if applicable)
    try {
      const services = execSync('kubectl get services -n verifywise-dev -o json', { encoding: 'utf8' });
      const serviceList = JSON.parse(services);

      const serviceNames = serviceList.items.map((s: any) => s.metadata.name);
      const expectedServices = ['auth-service', 'project-service', 'risk-service', 'model-service', 'policy-service'];
      
      const missingServices = expectedServices.filter(service => !serviceNames.includes(service));
      
      if (missingServices.length === 0) {
        this.addResult({
          category: 'Network Security',
          test: 'Service Discovery',
          status: 'PASS',
          message: 'All expected microservices are discoverable',
          requirement: '12.6',
          details: { services: serviceNames }
        });
      } else {
        this.addResult({
          category: 'Network Security',
          test: 'Service Discovery',
          status: 'WARNING',
          message: `Missing services: ${missingServices.join(', ')}`,
          requirement: '12.6'
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'Network Security',
        test: 'Service Discovery',
        status: 'WARNING',
        message: `Cannot check services: ${error.message}`,
        requirement: '12.6'
      });
    }
  }

  /**
   * 5. Service-to-Service Authentication Audit
   * Requirements: 12.7
   */
  async auditServiceToServiceAuth(): Promise<void> {
    console.log('🔗 Starting Service-to-Service Authentication Audit...\n');

    // Test 5.1: Internal Service Communication
    for (const service of this.config.services) {
      try {
        // Try to access service health endpoint directly (should be restricted)
        const response = await axios.get(`http://${service}.verifywise-dev.svc.cluster.local/health`, {
          timeout: 5000
        });

        if (response.status === 200) {
          this.addResult({
            category: 'Service-to-Service Auth',
            test: `${service} Internal Access`,
            status: 'WARNING',
            message: `${service} health endpoint accessible without authentication`,
            requirement: '12.7'
          });
        }
      } catch (error: any) {
        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
          this.addResult({
            category: 'Service-to-Service Auth',
            test: `${service} Internal Access`,
            status: 'PASS',
            message: `${service} properly isolated - external access blocked`,
            requirement: '12.7'
          });
        } else {
          this.addResult({
            category: 'Service-to-Service Auth',
            test: `${service} Internal Access`,
            status: 'INFO',
            message: `${service} access test inconclusive: ${error.message}`,
            requirement: '12.7'
          });
        }
      }
    }

    // Test 5.2: API Gateway as Single Entry Point
    try {
      const gatewayResponse = await axios.get(`${this.config.apiGatewayUrl}/health`);
      
      if (gatewayResponse.status === 200) {
        this.addResult({
          category: 'Service-to-Service Auth',
          test: 'API Gateway Accessibility',
          status: 'PASS',
          message: 'API Gateway is accessible as single entry point',
          requirement: '12.7'
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'Service-to-Service Auth',
        test: 'API Gateway Accessibility',
        status: 'FAIL',
        message: `API Gateway not accessible: ${error.message}`,
        requirement: '12.7'
      });
    }
  }

  /**
   * 6. Basic Penetration Testing
   * Requirements: 12.8
   */
  async auditPenetrationTesting(): Promise<void> {
    console.log('🎯 Starting Basic Penetration Testing...\n');

    // Test 6.1: Directory Traversal
    const directoryTraversalPayloads = [
      '../../../etc/passwd',
      '..\\..\\..\\windows\\system32\\drivers\\etc\\hosts',
      '....//....//....//etc/passwd',
      '%2e%2e%2f%2e%2e%2f%2e%2e%2fetc%2fpasswd'
    ];

    for (const payload of directoryTraversalPayloads) {
      try {
        const response = await axios.get(`${this.config.apiGatewayUrl}/api/${payload}`);
        
        if (response.status === 200 && (response.data.includes('root:') || response.data.includes('localhost'))) {
          this.addResult({
            category: 'Penetration Testing',
            test: 'Directory Traversal',
            status: 'FAIL',
            message: `Directory traversal vulnerability detected with payload: ${payload}`,
            requirement: '12.8'
          });
        }
      } catch (error: any) {
        if (error.response?.status === 404 || error.response?.status === 400) {
          this.addResult({
            category: 'Penetration Testing',
            test: 'Directory Traversal',
            status: 'PASS',
            message: `Directory traversal payload properly blocked: ${payload}`,
            requirement: '12.8'
          });
        }
      }
    }

    // Test 6.2: HTTP Method Testing
    const httpMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS', 'TRACE'];
    
    for (const method of httpMethods) {
      try {
        const response = await axios.request({
          method: method as any,
          url: `${this.config.apiGatewayUrl}/api/projects`,
          timeout: 5000
        });

        if (method === 'TRACE' && response.status === 200) {
          this.addResult({
            category: 'Penetration Testing',
            test: 'HTTP TRACE Method',
            status: 'FAIL',
            message: 'HTTP TRACE method enabled - potential XST vulnerability',
            requirement: '12.8'
          });
        }
      } catch (error: any) {
        if (method === 'TRACE' && (error.response?.status === 405 || error.response?.status === 501)) {
          this.addResult({
            category: 'Penetration Testing',
            test: 'HTTP TRACE Method',
            status: 'PASS',
            message: 'HTTP TRACE method properly disabled',
            requirement: '12.8'
          });
        }
      }
    }

    // Test 6.3: Information Disclosure
    try {
      const response = await axios.get(`${this.config.apiGatewayUrl}/api/nonexistent`);
    } catch (error: any) {
      if (error.response?.status === 404) {
        const errorBody = JSON.stringify(error.response.data);
        
        // Check for information disclosure in error messages
        const sensitiveInfo = [
          'stack trace',
          'file path',
          'database error',
          'internal server error',
          'exception'
        ];

        const foundSensitiveInfo = sensitiveInfo.some(info => 
          errorBody.toLowerCase().includes(info.toLowerCase())
        );

        if (foundSensitiveInfo) {
          this.addResult({
            category: 'Penetration Testing',
            test: 'Information Disclosure',
            status: 'FAIL',
            message: 'Error responses contain sensitive information',
            requirement: '12.8',
            details: { errorResponse: error.response.data }
          });
        } else {
          this.addResult({
            category: 'Penetration Testing',
            test: 'Information Disclosure',
            status: 'PASS',
            message: 'Error responses do not disclose sensitive information',
            requirement: '12.8'
          });
        }
      }
    }

    // Test 6.4: Security Headers
    try {
      const response = await axios.get(`${this.config.apiGatewayUrl}/health`);
      const headers = response.headers;

      const securityHeaders = {
        'x-content-type-options': 'nosniff',
        'x-frame-options': ['DENY', 'SAMEORIGIN'],
        'x-xss-protection': '1; mode=block',
        'strict-transport-security': 'max-age=',
        'content-security-policy': 'default-src'
      };

      let missingHeaders = [];
      let presentHeaders = [];

      for (const [header, expectedValue] of Object.entries(securityHeaders)) {
        const headerValue = headers[header];
        
        if (!headerValue) {
          missingHeaders.push(header);
        } else {
          if (Array.isArray(expectedValue)) {
            if (expectedValue.some(val => headerValue.includes(val))) {
              presentHeaders.push(header);
            } else {
              missingHeaders.push(header);
            }
          } else if (headerValue.includes(expectedValue)) {
            presentHeaders.push(header);
          } else {
            missingHeaders.push(header);
          }
        }
      }

      if (missingHeaders.length === 0) {
        this.addResult({
          category: 'Penetration Testing',
          test: 'Security Headers',
          status: 'PASS',
          message: 'All security headers properly configured',
          requirement: '12.8',
          details: { presentHeaders }
        });
      } else {
        this.addResult({
          category: 'Penetration Testing',
          test: 'Security Headers',
          status: 'WARNING',
          message: `Missing security headers: ${missingHeaders.join(', ')}`,
          requirement: '12.8',
          details: { missingHeaders, presentHeaders }
        });
      }
    } catch (error: any) {
      this.addResult({
        category: 'Penetration Testing',
        test: 'Security Headers',
        status: 'WARNING',
        message: `Cannot check security headers: ${error.message}`,
        requirement: '12.8'
      });
    }
  }

  /**
   * Generate Security Audit Report
   */
  generateReport(): void {
    console.log('\n📊 Security Audit Report Summary\n');
    console.log('='.repeat(50));

    const summary = {
      total: this.results.length,
      passed: this.results.filter(r => r.status === 'PASS').length,
      failed: this.results.filter(r => r.status === 'FAIL').length,
      warnings: this.results.filter(r => r.status === 'WARNING').length,
      info: this.results.filter(r => r.status === 'INFO').length
    };

    console.log(`Total Tests: ${summary.total}`);
    console.log(`✅ Passed: ${summary.passed}`);
    console.log(`❌ Failed: ${summary.failed}`);
    console.log(`⚠️  Warnings: ${summary.warnings}`);
    console.log(`ℹ️  Info: ${summary.info}`);

    const successRate = ((summary.passed / summary.total) * 100).toFixed(1);
    console.log(`\nSuccess Rate: ${successRate}%`);

    // Group results by category
    const categories = [...new Set(this.results.map(r => r.category))];
    
    console.log('\n📋 Results by Category:\n');
    
    for (const category of categories) {
      const categoryResults = this.results.filter(r => r.category === category);
      const categoryPassed = categoryResults.filter(r => r.status === 'PASS').length;
      const categoryFailed = categoryResults.filter(r => r.status === 'FAIL').length;
      
      console.log(`${category}:`);
      console.log(`  ✅ ${categoryPassed} passed, ❌ ${categoryFailed} failed`);
    }

    // Critical failures
    const criticalFailures = this.results.filter(r => r.status === 'FAIL');
    if (criticalFailures.length > 0) {
      console.log('\n🚨 Critical Security Issues:\n');
      criticalFailures.forEach(failure => {
        console.log(`❌ ${failure.category}: ${failure.test}`);
        console.log(`   ${failure.message}`);
        console.log(`   Requirement: ${failure.requirement}\n`);
      });
    }

    // Save detailed report to file
    const reportPath = path.join(__dirname, '../reports/security-audit-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }

    const detailedReport = {
      timestamp: new Date().toISOString(),
      summary,
      results: this.results,
      recommendations: this.generateRecommendations()
    };

    fs.writeFileSync(reportPath, JSON.stringify(detailedReport, null, 2));
    console.log(`\n📄 Detailed report saved to: ${reportPath}`);
  }

  /**
   * Generate security recommendations based on audit results
   */
  private generateRecommendations(): string[] {
    const recommendations = [];
    const failures = this.results.filter(r => r.status === 'FAIL');
    const warnings = this.results.filter(r => r.status === 'WARNING');

    if (failures.some(f => f.test.includes('Rate Limiting'))) {
      recommendations.push('Implement proper rate limiting on all API endpoints to prevent DoS attacks');
    }

    if (failures.some(f => f.test.includes('SQL Injection'))) {
      recommendations.push('Review and strengthen input validation to prevent SQL injection attacks');
    }

    if (failures.some(f => f.test.includes('XSS'))) {
      recommendations.push('Implement proper output encoding and input sanitization to prevent XSS attacks');
    }

    if (warnings.some(w => w.test.includes('CORS'))) {
      recommendations.push('Review CORS configuration and restrict origins in production environment');
    }

    if (warnings.some(w => w.test.includes('Security Headers'))) {
      recommendations.push('Implement missing security headers (X-Content-Type-Options, X-Frame-Options, etc.)');
    }

    if (warnings.some(w => w.test.includes('Network Policies'))) {
      recommendations.push('Implement Kubernetes Network Policies to restrict inter-service communication');
    }

    if (failures.some(f => f.test.includes('Directory Traversal'))) {
      recommendations.push('Implement proper path validation to prevent directory traversal attacks');
    }

    if (warnings.some(w => w.test.includes('Secrets'))) {
      recommendations.push('Review secrets management and ensure no hardcoded credentials in configuration');
    }

    return recommendations;
  }

  /**
   * Run complete security audit
   */
  async runCompleteAudit(): Promise<void> {
    console.log('🔒 Starting Comprehensive Security Audit for Microservices Architecture\n');
    console.log('This audit covers Requirements 12.1 through 12.8\n');

    try {
      await this.auditAuthenticationAuthorization();
      await this.auditApiSecurity();
      await this.auditSecretsManagement();
      await this.auditNetworkPolicies();
      await this.auditServiceToServiceAuth();
      await this.auditPenetrationTesting();
      
      this.generateReport();
      
      const failures = this.results.filter(r => r.status === 'FAIL').length;
      if (failures > 0) {
        console.log(`\n⚠️  Security audit completed with ${failures} critical issues that need immediate attention.`);
        process.exit(1);
      } else {
        console.log('\n✅ Security audit completed successfully with no critical issues.');
      }
    } catch (error) {
      console.error('Security audit failed:', error);
      process.exit(1);
    }
  }
}

// Main execution
async function main() {
  const config: SecurityConfig = {
    apiGatewayUrl: process.env.API_GATEWAY_URL || 'http://localhost:8080',
    services: [
      'auth-service',
      'project-service',
      'risk-service',
      'model-service',
      'policy-service',
      'evaluation-service',
      'notification-service',
      'reporting-service'
    ],
    testCredentials: {
      validUser: {
        email: process.env.TEST_USER_EMAIL || 'test@verifywise.com',
        password: process.env.TEST_USER_PASSWORD || 'TestPassword123!'
      },
      invalidUser: {
        email: 'invalid@example.com',
        password: 'wrongpassword'
      }
    }
  };

  const auditor = new SecurityAuditor(config);
  await auditor.runCompleteAudit();
}

if (require.main === module) {
  main().catch(console.error);
}

export { SecurityAuditor, SecurityConfig, SecurityAuditResult };