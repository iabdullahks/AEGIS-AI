#!/usr/bin/env ts-node

/**
 * Comprehensive Backward Compatibility Validation Script
 * 
 * This script orchestrates all backward compatibility tests including:
 * - API endpoint availability and response format
 * - Feature flag functionality
 * - Data consistency across services
 * - Performance regression testing
 * 
 * Requirements: 1.3, 10.3, 10.4, 10.5, 10.6
 */

import { execSync } from 'child_process';
import { BackwardCompatibilityTester } from '../tests/backward-compatibility.test';
import { FeatureFlagTester } from './test-feature-flags';
import { DataConsistencyValidator } from './validate-data-consistency';

interface TestResult {
  name: string;
  passed: boolean;
  duration: number;
  details?: string;
}

class BackwardCompatibilityValidator {
  private results: TestResult[] = [];
  private apiGatewayUrl: string;

  constructor(apiGatewayUrl: string = 'http://localhost:8080') {
    this.apiGatewayUrl = apiGatewayUrl;
  }

  /**
   * Check if required infrastructure is running
   */
  async checkInfrastructure(): Promise<boolean> {
    console.log('🔍 Checking infrastructure status...');
    
    try {
      // Check if API Gateway is accessible
      const response = await fetch(`${this.apiGatewayUrl}/health`);
      if (!response.ok) {
        console.log('❌ API Gateway health check failed');
        return false;
      }
      console.log('✅ API Gateway is accessible');

      // Check Kubernetes pods
      try {
        const pods = execSync(
          'kubectl get pods -n verifywise-dev --no-headers',
          { encoding: 'utf8' }
        );
        
        const runningPods = pods.split('\n').filter(line => 
          line.includes('Running') || line.includes('Completed')
        ).length;
        
        console.log(`✅ Found ${runningPods} running pods in verifywise-dev namespace`);
        
        if (runningPods === 0) {
          console.log('⚠️  No running pods found, some tests may fail');
        }
      } catch (error) {
        console.log('⚠️  Could not check Kubernetes pods:', error);
      }

      return true;
    } catch (error) {
      console.log('❌ Infrastructure check failed:', error);
      return false;
    }
  }

  /**
   * Run API endpoint compatibility tests
   */
  async runApiCompatibilityTests(): Promise<TestResult> {
    console.log('\n🧪 Running API Compatibility Tests...');
    const startTime = Date.now();
    
    try {
      const tester = new BackwardCompatibilityTester({
        baseURL: this.apiGatewayUrl,
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        }
      });

      await tester.setupAuth();
      
      const endpoints = tester.getApiEndpoints();
      let passedEndpoints = 0;
      let failedEndpoints = 0;
      
      console.log(`  Testing ${endpoints.length} API endpoints...`);
      
      for (const endpoint of endpoints) {
        const result = await tester.testEndpoint(endpoint);
        
        // Consider endpoint working if it's not 404 and not 5xx
        if (result.status !== 404 && result.status < 500) {
          passedEndpoints++;
          console.log(`    ✅ ${endpoint.method} ${endpoint.path}: ${result.status}`);
        } else {
          failedEndpoints++;
          console.log(`    ❌ ${endpoint.method} ${endpoint.path}: ${result.status} ${result.error || ''}`);
        }
      }
      
      const successRate = passedEndpoints / endpoints.length;
      const passed = successRate >= 0.8; // 80% success rate required
      
      return {
        name: 'API Compatibility Tests',
        passed,
        duration: Date.now() - startTime,
        details: `${passedEndpoints}/${endpoints.length} endpoints working (${(successRate * 100).toFixed(1)}%)`
      };
    } catch (error) {
      return {
        name: 'API Compatibility Tests',
        passed: false,
        duration: Date.now() - startTime,
        details: `Error: ${error}`
      };
    }
  }

  /**
   * Run feature flag tests
   */
  async runFeatureFlagTests(): Promise<TestResult> {
    console.log('\n🧪 Running Feature Flag Tests...');
    const startTime = Date.now();
    
    try {
      const tester = new FeatureFlagTester(this.apiGatewayUrl);
      const tests = tester.getFeatureFlagTests();
      
      let passedTests = 0;
      let totalTests = tests.length;
      
      for (const test of tests) {
        try {
          const result = await tester.runFeatureFlagTest(test);
          if (result.success) {
            passedTests++;
          }
        } catch (error) {
          console.log(`    ❌ ${test.name} failed:`, error);
        }
      }
      
      // Reset feature flags to enabled state
      for (const test of tests) {
        try {
          await tester.setFeatureFlag(test.flagName, true);
        } catch (error) {
          console.warn(`Warning: Failed to reset ${test.flagName}`);
        }
      }
      
      const passed = passedTests === totalTests;
      
      return {
        name: 'Feature Flag Tests',
        passed,
        duration: Date.now() - startTime,
        details: `${passedTests}/${totalTests} feature flag tests passed`
      };
    } catch (error) {
      return {
        name: 'Feature Flag Tests',
        passed: false,
        duration: Date.now() - startTime,
        details: `Error: ${error}`
      };
    }
  }

  /**
   * Run data consistency tests
   */
  async runDataConsistencyTests(): Promise<TestResult> {
    console.log('\n🧪 Running Data Consistency Tests...');
    const startTime = Date.now();
    
    try {
      const validator = new DataConsistencyValidator(this.apiGatewayUrl);
      await validator.setupAuth();
      
      // Run individual consistency checks
      const checks = [
        () => validator.checkUserDataConsistency(),
        () => validator.checkProjectDataConsistency(),
        () => validator.checkCrossServiceReferences(),
        () => validator.checkEventConsistency()
      ];
      
      let passedChecks = 0;
      
      for (const check of checks) {
        try {
          const result = await check();
          if (result) {
            passedChecks++;
          }
        } catch (error) {
          console.log(`    ❌ Consistency check failed:`, error);
        }
      }
      
      const passed = passedChecks === checks.length;
      
      return {
        name: 'Data Consistency Tests',
        passed,
        duration: Date.now() - startTime,
        details: `${passedChecks}/${checks.length} consistency checks passed`
      };
    } catch (error) {
      return {
        name: 'Data Consistency Tests',
        passed: false,
        duration: Date.now() - startTime,
        details: `Error: ${error}`
      };
    }
  }

  /**
   * Run performance regression tests
   */
  async runPerformanceTests(): Promise<TestResult> {
    console.log('\n🧪 Running Performance Regression Tests...');
    const startTime = Date.now();
    
    try {
      const tester = new BackwardCompatibilityTester({
        baseURL: this.apiGatewayUrl,
        timeout: 30000,
        headers: {}
      });

      await tester.setupAuth();
      
      const performanceEndpoints = [
        { method: 'GET' as const, path: '/health', requiresAuth: false, description: 'Health check' },
        { method: 'GET' as const, path: '/api/users', requiresAuth: true, description: 'Get users' },
        { method: 'GET' as const, path: '/api/projects', requiresAuth: true, description: 'Get projects' },
        { method: 'GET' as const, path: '/api/dashboard/executive', requiresAuth: true, description: 'Executive dashboard' }
      ];
      
      let passedTests = 0;
      const maxAcceptableTime = 5000; // 5 seconds
      
      for (const endpoint of performanceEndpoints) {
        const result = await tester.testEndpoint(endpoint);
        
        if (result.responseTime < maxAcceptableTime) {
          passedTests++;
          console.log(`    ✅ ${endpoint.path}: ${result.responseTime}ms`);
        } else {
          console.log(`    ❌ ${endpoint.path}: ${result.responseTime}ms (too slow)`);
        }
      }
      
      const passed = passedTests === performanceEndpoints.length;
      
      return {
        name: 'Performance Regression Tests',
        passed,
        duration: Date.now() - startTime,
        details: `${passedTests}/${performanceEndpoints.length} endpoints under ${maxAcceptableTime}ms`
      };
    } catch (error) {
      return {
        name: 'Performance Regression Tests',
        passed: false,
        duration: Date.now() - startTime,
        details: `Error: ${error}`
      };
    }
  }

  /**
   * Generate test report
   */
  generateReport(): void {
    console.log('\n📊 Backward Compatibility Test Report');
    console.log('=' .repeat(50));
    
    const totalTests = this.results.length;
    const passedTests = this.results.filter(r => r.passed).length;
    const totalDuration = this.results.reduce((sum, r) => sum + r.duration, 0);
    
    console.log(`\nOverall Results:`);
    console.log(`  Tests Passed: ${passedTests}/${totalTests}`);
    console.log(`  Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    console.log(`  Total Duration: ${(totalDuration / 1000).toFixed(1)}s`);
    
    console.log(`\nDetailed Results:`);
    for (const result of this.results) {
      const status = result.passed ? '✅' : '❌';
      const duration = (result.duration / 1000).toFixed(1);
      console.log(`  ${status} ${result.name} (${duration}s)`);
      if (result.details) {
        console.log(`     ${result.details}`);
      }
    }
    
    if (passedTests === totalTests) {
      console.log('\n🎉 All backward compatibility tests passed!');
      console.log('   The microservices migration maintains full backward compatibility.');
    } else {
      console.log('\n❌ Some backward compatibility tests failed!');
      console.log('   Review the failed tests and fix issues before proceeding.');
    }
  }

  /**
   * Run all backward compatibility tests
   */
  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Comprehensive Backward Compatibility Validation');
    console.log(`API Gateway URL: ${this.apiGatewayUrl}`);
    console.log(`Timestamp: ${new Date().toISOString()}`);
    
    // Check infrastructure first
    const infrastructureReady = await this.checkInfrastructure();
    if (!infrastructureReady) {
      console.log('❌ Infrastructure not ready, aborting tests');
      process.exit(1);
    }
    
    // Run all test suites
    const testSuites = [
      () => this.runApiCompatibilityTests(),
      () => this.runFeatureFlagTests(),
      () => this.runDataConsistencyTests(),
      () => this.runPerformanceTests()
    ];
    
    for (const testSuite of testSuites) {
      const result = await testSuite();
      this.results.push(result);
    }
    
    // Generate and display report
    this.generateReport();
    
    // Exit with appropriate code
    const allPassed = this.results.every(r => r.passed);
    process.exit(allPassed ? 0 : 1);
  }
}

// Main execution
async function main() {
  const apiGatewayUrl = process.env.API_GATEWAY_URL || 'http://localhost:8080';
  
  const validator = new BackwardCompatibilityValidator(apiGatewayUrl);
  await validator.runAllTests();
}

if (require.main === module) {
  main().catch(error => {
    console.error('❌ Backward compatibility validation failed:', error);
    process.exit(1);
  });
}

export { BackwardCompatibilityValidator };