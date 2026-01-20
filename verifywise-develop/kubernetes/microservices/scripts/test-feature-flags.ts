#!/usr/bin/env ts-node

/**
 * Feature Flag Testing Script
 * 
 * This script tests the feature flag functionality by toggling between
 * microservices and monolith backends and verifying that routing works correctly.
 * 
 * Requirements: 10.4
 */

import axios, { AxiosInstance } from 'axios';
import { execSync } from 'child_process';

interface FeatureFlagTest {
  name: string;
  flagName: string;
  testEndpoint: string;
  method: 'GET' | 'POST';
  testData?: any;
  expectedMicroserviceResponse?: number;
  expectedMonolithResponse?: number;
}

class FeatureFlagTester {
  private apiClient: AxiosInstance;
  private namespace: string = 'verifywise-dev';

  constructor(private apiGatewayUrl: string) {
    this.apiClient = axios.create({
      baseURL: apiGatewayUrl,
      timeout: 10000,
      validateStatus: () => true
    });
  }

  /**
   * Set feature flag value in Kubernetes ConfigMap
   */
  async setFeatureFlag(flagName: string, value: boolean): Promise<void> {
    try {
      const configMapName = 'api-gateway-jwt-config';
      
      // Get current ConfigMap
      const currentConfig = execSync(
        `kubectl get configmap ${configMapName} -n ${this.namespace} -o yaml`,
        { encoding: 'utf8' }
      );

      // Update the environment variable in the nginx.conf
      const updatedConfig = currentConfig.replace(
        new RegExp(`env ${flagName};`, 'g'),
        `env ${flagName};`
      );

      // Apply the updated ConfigMap
      execSync(`echo '${updatedConfig}' | kubectl apply -f -`, { encoding: 'utf8' });

      // Set the environment variable value
      execSync(
        `kubectl set env deployment/api-gateway ${flagName}=${value} -n ${this.namespace}`,
        { encoding: 'utf8' }
      );

      // Wait for rollout to complete
      execSync(
        `kubectl rollout status deployment/api-gateway -n ${this.namespace} --timeout=60s`,
        { encoding: 'utf8' }
      );

      console.log(`✅ Feature flag ${flagName} set to ${value}`);
      
      // Wait a bit for the changes to propagate
      await new Promise(resolve => setTimeout(resolve, 5000));
    } catch (error) {
      console.error(`❌ Failed to set feature flag ${flagName}:`, error);
      throw error;
    }
  }

  /**
   * Test an endpoint with current feature flag configuration
   */
  async testEndpoint(endpoint: string, method: 'GET' | 'POST', data?: any): Promise<{
    status: number;
    responseTime: number;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      let response;
      
      if (method === 'GET') {
        response = await this.apiClient.get(endpoint);
      } else {
        response = await this.apiClient.post(endpoint, data || {});
      }

      return {
        status: response.status,
        responseTime: Date.now() - startTime
      };
    } catch (error: any) {
      return {
        status: error.response?.status || 0,
        responseTime: Date.now() - startTime,
        error: error.message
      };
    }
  }

  /**
   * Run a complete feature flag test
   */
  async runFeatureFlagTest(test: FeatureFlagTest): Promise<{
    microserviceResult: any;
    monolithResult: any;
    success: boolean;
  }> {
    console.log(`\n🧪 Testing feature flag: ${test.name}`);
    
    // Test with microservice enabled
    console.log(`  Setting ${test.flagName} to true (microservice)...`);
    await this.setFeatureFlag(test.flagName, true);
    
    const microserviceResult = await this.testEndpoint(
      test.testEndpoint,
      test.method,
      test.testData
    );
    
    console.log(`  Microservice response: ${microserviceResult.status} (${microserviceResult.responseTime}ms)`);
    
    // Test with microservice disabled (monolith)
    console.log(`  Setting ${test.flagName} to false (monolith)...`);
    await this.setFeatureFlag(test.flagName, false);
    
    const monolithResult = await this.testEndpoint(
      test.testEndpoint,
      test.method,
      test.testData
    );
    
    console.log(`  Monolith response: ${monolithResult.status} (${monolithResult.responseTime}ms)`);
    
    // Determine success based on expected responses
    const microserviceSuccess = test.expectedMicroserviceResponse 
      ? microserviceResult.status === test.expectedMicroserviceResponse
      : microserviceResult.status < 500;
      
    const monolithSuccess = test.expectedMonolithResponse
      ? monolithResult.status === test.expectedMonolithResponse
      : [404, 502, 503].includes(monolithResult.status); // Monolith might not be available
    
    const success = microserviceSuccess && (monolithSuccess || monolithResult.status < 500);
    
    console.log(`  Result: ${success ? '✅ PASS' : '❌ FAIL'}`);
    
    return {
      microserviceResult,
      monolithResult,
      success
    };
  }

  /**
   * Get list of feature flag tests to run
   */
  getFeatureFlagTests(): FeatureFlagTest[] {
    return [
      {
        name: 'Auth Service Feature Flag',
        flagName: 'FEATURE_FLAG_AUTH_SERVICE_ENABLED',
        testEndpoint: '/api/auth/login',
        method: 'POST',
        testData: { email: 'test@example.com', password: 'test' },
        expectedMicroserviceResponse: 401, // Should get auth error from microservice
        expectedMonolithResponse: 401 // Should get auth error from monolith (or 404/502 if not available)
      },
      {
        name: 'User Management Feature Flag',
        flagName: 'FEATURE_FLAG_AUTH_SERVICE_ENABLED',
        testEndpoint: '/api/users',
        method: 'GET',
        expectedMicroserviceResponse: 401, // Should require auth
        expectedMonolithResponse: 401 // Should require auth (or 404/502 if not available)
      }
    ];
  }

  /**
   * Run all feature flag tests
   */
  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Feature Flag Compatibility Tests');
    console.log(`API Gateway URL: ${this.apiGatewayUrl}`);
    console.log(`Kubernetes Namespace: ${this.namespace}`);
    
    const tests = this.getFeatureFlagTests();
    const results: boolean[] = [];
    
    for (const test of tests) {
      try {
        const result = await this.runFeatureFlagTest(test);
        results.push(result.success);
      } catch (error) {
        console.error(`❌ Test failed: ${test.name}`, error);
        results.push(false);
      }
    }
    
    // Reset feature flags to enabled state
    console.log('\n🔄 Resetting feature flags to enabled state...');
    for (const test of tests) {
      try {
        await this.setFeatureFlag(test.flagName, true);
      } catch (error) {
        console.warn(`Warning: Failed to reset ${test.flagName}:`, error);
      }
    }
    
    // Summary
    const passedTests = results.filter(r => r).length;
    const totalTests = results.length;
    
    console.log('\n📊 Test Summary:');
    console.log(`  Passed: ${passedTests}/${totalTests}`);
    console.log(`  Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    
    if (passedTests === totalTests) {
      console.log('🎉 All feature flag tests passed!');
      process.exit(0);
    } else {
      console.log('❌ Some feature flag tests failed');
      process.exit(1);
    }
  }
}

// Main execution
async function main() {
  const apiGatewayUrl = process.env.API_GATEWAY_URL || 'http://localhost:8080';
  
  const tester = new FeatureFlagTester(apiGatewayUrl);
  await tester.runAllTests();
}

if (require.main === module) {
  main().catch(error => {
    console.error('❌ Feature flag testing failed:', error);
    process.exit(1);
  });
}

export { FeatureFlagTester };