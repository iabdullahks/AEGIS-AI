/**
 * Infrastructure Integration Validation Script
 * 
 * This script validates that all infrastructure integrations are working correctly:
 * - Service Registry (Consul)
 * - Configuration Service (Consul KV)
 * - Distributed Tracing
 * - Prometheus Metrics
 * - Health Checks
 */

import axios from 'axios';
import * as dotenv from 'dotenv';

dotenv.config();

const RISK_SERVICE_URL = process.env.RISK_SERVICE_URL || 'http://localhost:3003';
const CONSUL_URL = process.env.CONSUL_URL || 'http://localhost:8500';
const SERVICE_NAME = process.env.SERVICE_NAME || 'risk-service';
const SERVICE_ID = process.env.SERVICE_ID || 'risk-service-1';

interface ValidationResult {
  test: string;
  passed: boolean;
  message: string;
  details?: any;
}

const results: ValidationResult[] = [];

/**
 * Add validation result
 */
function addResult(test: string, passed: boolean, message: string, details?: any): void {
  results.push({ test, passed, message, details });
  const status = passed ? '✓' : '✗';
  console.log(`${status} ${test}: ${message}`);
  if (details) {
    console.log('  Details:', JSON.stringify(details, null, 2));
  }
}

/**
 * Test 1: Health Check Endpoint
 */
async function testHealthCheck(): Promise<void> {
  console.log('\n=== Testing Health Check ===');
  try {
    const response = await axios.get(`${RISK_SERVICE_URL}/health`);
    
    if (response.status === 200 && response.data.status === 'healthy') {
      addResult(
        'Health Check',
        true,
        'Service is healthy',
        response.data
      );
    } else {
      addResult(
        'Health Check',
        false,
        'Service health check returned unexpected response',
        response.data
      );
    }
  } catch (error) {
    addResult(
      'Health Check',
      false,
      `Failed to connect to health endpoint: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Test 2: Readiness Check Endpoint
 */
async function testReadinessCheck(): Promise<void> {
  console.log('\n=== Testing Readiness Check ===');
  try {
    const response = await axios.get(`${RISK_SERVICE_URL}/ready`);
    
    if (response.status === 200 && response.data.status === 'ready') {
      addResult(
        'Readiness Check',
        true,
        'Service is ready',
        response.data
      );
    } else {
      addResult(
        'Readiness Check',
        false,
        'Service readiness check returned unexpected response',
        response.data
      );
    }
  } catch (error) {
    addResult(
      'Readiness Check',
      false,
      `Failed to connect to readiness endpoint: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Test 3: Metrics Endpoint
 */
async function testMetricsEndpoint(): Promise<void> {
  console.log('\n=== Testing Metrics Endpoint ===');
  try {
    const response = await axios.get(`${RISK_SERVICE_URL}/metrics`);
    
    if (response.status === 200 && response.headers['content-type']?.includes('text/plain')) {
      const metrics = response.data;
      
      // Check for expected metrics
      const expectedMetrics = [
        'risk_service_health_status',
        'risk_service_http_requests_total',
        'risk_service_database_connection_status',
        'risk_service_service_registry_connection_status',
        'risk_service_event_bus_connection_status',
      ];
      
      const foundMetrics = expectedMetrics.filter(metric => metrics.includes(metric));
      
      if (foundMetrics.length === expectedMetrics.length) {
        addResult(
          'Metrics Endpoint',
          true,
          `All expected metrics found (${foundMetrics.length}/${expectedMetrics.length})`,
          { foundMetrics }
        );
      } else {
        const missingMetrics = expectedMetrics.filter(m => !foundMetrics.includes(m));
        addResult(
          'Metrics Endpoint',
          false,
          `Some metrics missing (${foundMetrics.length}/${expectedMetrics.length})`,
          { foundMetrics, missingMetrics }
        );
      }
    } else {
      addResult(
        'Metrics Endpoint',
        false,
        'Metrics endpoint returned unexpected response'
      );
    }
  } catch (error) {
    addResult(
      'Metrics Endpoint',
      false,
      `Failed to connect to metrics endpoint: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Test 4: Service Registry Registration
 */
async function testServiceRegistration(): Promise<void> {
  console.log('\n=== Testing Service Registry Registration ===');
  try {
    const response = await axios.get(`${CONSUL_URL}/v1/agent/services`);
    
    if (response.status === 200) {
      const services = response.data;
      
      if (services[SERVICE_ID]) {
        const service = services[SERVICE_ID];
        addResult(
          'Service Registration',
          true,
          `Service registered in Consul as ${SERVICE_ID}`,
          {
            id: service.ID,
            service: service.Service,
            address: service.Address,
            port: service.Port,
            tags: service.Tags,
          }
        );
      } else {
        addResult(
          'Service Registration',
          false,
          `Service ${SERVICE_ID} not found in Consul`,
          { availableServices: Object.keys(services) }
        );
      }
    }
  } catch (error) {
    addResult(
      'Service Registration',
      false,
      `Failed to check Consul service registry: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Test 5: Service Health in Consul
 */
async function testServiceHealthInConsul(): Promise<void> {
  console.log('\n=== Testing Service Health in Consul ===');
  try {
    const response = await axios.get(`${CONSUL_URL}/v1/health/service/${SERVICE_NAME}`);
    
    if (response.status === 200 && response.data.length > 0) {
      const healthChecks = response.data[0].Checks;
      const passingChecks = healthChecks.filter((check: any) => check.Status === 'passing');
      
      if (passingChecks.length === healthChecks.length) {
        addResult(
          'Service Health in Consul',
          true,
          `All health checks passing (${passingChecks.length}/${healthChecks.length})`,
          { checks: healthChecks.map((c: any) => ({ name: c.Name, status: c.Status })) }
        );
      } else {
        addResult(
          'Service Health in Consul',
          false,
          `Some health checks failing (${passingChecks.length}/${healthChecks.length})`,
          { checks: healthChecks.map((c: any) => ({ name: c.Name, status: c.Status })) }
        );
      }
    } else {
      addResult(
        'Service Health in Consul',
        false,
        'No health check data found in Consul'
      );
    }
  } catch (error) {
    addResult(
      'Service Health in Consul',
      false,
      `Failed to check service health in Consul: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Test 6: Configuration Service
 */
async function testConfigurationService(): Promise<void> {
  console.log('\n=== Testing Configuration Service ===');
  try {
    // Try to get service configuration
    const response = await axios.get(
      `${CONSUL_URL}/v1/kv/services/${SERVICE_NAME}?recurse=true`
    );
    
    if (response.status === 200) {
      const configs = response.data;
      addResult(
        'Configuration Service',
        true,
        `Configuration keys found in Consul (${configs.length} keys)`,
        { keys: configs.map((c: any) => c.Key) }
      );
    }
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      addResult(
        'Configuration Service',
        true,
        'No configuration keys found (using defaults)',
        { note: 'This is acceptable - service uses environment variables as defaults' }
      );
    } else {
      addResult(
        'Configuration Service',
        false,
        `Failed to check configuration service: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }
}

/**
 * Test 7: Distributed Tracing
 */
async function testDistributedTracing(): Promise<void> {
  console.log('\n=== Testing Distributed Tracing ===');
  try {
    const correlationId = `test-${Date.now()}`;
    
    const response = await axios.get(`${RISK_SERVICE_URL}/health`, {
      headers: {
        'X-Correlation-ID': correlationId,
      },
    });
    
    if (response.status === 200) {
      const responseCorrelationId = response.headers['x-correlation-id'];
      
      if (responseCorrelationId === correlationId) {
        addResult(
          'Distributed Tracing',
          true,
          'Correlation ID propagated correctly',
          {
            sent: correlationId,
            received: responseCorrelationId,
            spanId: response.headers['x-span-id'],
          }
        );
      } else {
        addResult(
          'Distributed Tracing',
          false,
          'Correlation ID not propagated correctly',
          {
            sent: correlationId,
            received: responseCorrelationId,
          }
        );
      }
    }
  } catch (error) {
    addResult(
      'Distributed Tracing',
      false,
      `Failed to test distributed tracing: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Print summary
 */
function printSummary(): void {
  console.log('\n' + '='.repeat(60));
  console.log('VALIDATION SUMMARY');
  console.log('='.repeat(60));
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const total = results.length;
  
  console.log(`\nTotal Tests: ${total}`);
  console.log(`Passed: ${passed} ✓`);
  console.log(`Failed: ${failed} ✗`);
  console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
  
  if (failed > 0) {
    console.log('\nFailed Tests:');
    results
      .filter(r => !r.passed)
      .forEach(r => {
        console.log(`  - ${r.test}: ${r.message}`);
      });
  }
  
  console.log('\n' + '='.repeat(60));
  
  // Exit with appropriate code
  process.exit(failed > 0 ? 1 : 0);
}

/**
 * Main validation function
 */
async function main(): Promise<void> {
  console.log('Risk Service Infrastructure Integration Validation');
  console.log('='.repeat(60));
  console.log(`Risk Service URL: ${RISK_SERVICE_URL}`);
  console.log(`Consul URL: ${CONSUL_URL}`);
  console.log(`Service Name: ${SERVICE_NAME}`);
  console.log(`Service ID: ${SERVICE_ID}`);
  
  // Run all tests
  await testHealthCheck();
  await testReadinessCheck();
  await testMetricsEndpoint();
  await testServiceRegistration();
  await testServiceHealthInConsul();
  await testConfigurationService();
  await testDistributedTracing();
  
  // Print summary
  printSummary();
}

// Run validation
main().catch(error => {
  console.error('Validation failed with error:', error);
  process.exit(1);
});
