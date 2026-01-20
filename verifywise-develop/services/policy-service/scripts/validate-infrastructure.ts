/**
 * Infrastructure Integration Validation Script
 * Tests service registry, config service, tracing, and metrics
 */
import axios from 'axios';
import { config } from '../src/config';

const SERVICE_URL = `http://localhost:${config.port}`;
const CONSUL_URL = `http://${config.serviceRegistry.host}:${config.serviceRegistry.port}`;

interface ValidationResult {
  component: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  message: string;
  details?: any;
}

const results: ValidationResult[] = [];

/**
 * Test health endpoint
 */
async function testHealthEndpoint(): Promise<void> {
  console.log('\n🔍 Testing Health Endpoint...');
  try {
    const response = await axios.get(`${SERVICE_URL}/health`);
    
    if (response.status === 200 && response.data.status === 'healthy') {
      results.push({
        component: 'Health Endpoint',
        status: 'PASS',
        message: 'Health endpoint responding correctly',
        details: response.data,
      });
      console.log('✅ Health endpoint: PASS');
    } else {
      results.push({
        component: 'Health Endpoint',
        status: 'FAIL',
        message: 'Health endpoint returned unexpected response',
        details: response.data,
      });
      console.log('❌ Health endpoint: FAIL');
    }
  } catch (error) {
    results.push({
      component: 'Health Endpoint',
      status: 'FAIL',
      message: `Health endpoint error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });
    console.log('❌ Health endpoint: FAIL');
  }
}

/**
 * Test metrics endpoint
 */
async function testMetricsEndpoint(): Promise<void> {
  console.log('\n🔍 Testing Metrics Endpoint...');
  try {
    const response = await axios.get(`${SERVICE_URL}/metrics`);
    
    if (response.status === 200 && response.data.includes('policy_service_')) {
      results.push({
        component: 'Metrics Endpoint',
        status: 'PASS',
        message: 'Metrics endpoint exposing Prometheus metrics',
      });
      console.log('✅ Metrics endpoint: PASS');
      
      // Check for specific metrics
      const metricsText = response.data;
      const expectedMetrics = [
        'policy_service_http_requests_total',
        'policy_service_health_status',
        'policy_service_database_connection_status',
      ];
      
      for (const metric of expectedMetrics) {
        if (metricsText.includes(metric)) {
          console.log(`  ✓ Found metric: ${metric}`);
        } else {
          console.log(`  ⚠ Missing metric: ${metric}`);
        }
      }
    } else {
      results.push({
        component: 'Metrics Endpoint',
        status: 'FAIL',
        message: 'Metrics endpoint not returning valid Prometheus metrics',
      });
      console.log('❌ Metrics endpoint: FAIL');
    }
  } catch (error) {
    results.push({
      component: 'Metrics Endpoint',
      status: 'FAIL',
      message: `Metrics endpoint error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });
    console.log('❌ Metrics endpoint: FAIL');
  }
}

/**
 * Test service registry integration
 */
async function testServiceRegistry(): Promise<void> {
  console.log('\n🔍 Testing Service Registry Integration...');
  try {
    const response = await axios.get(
      `${CONSUL_URL}/v1/health/service/${config.serviceRegistry.serviceName}?passing=true`
    );
    
    if (response.status === 200 && response.data.length > 0) {
      const service = response.data[0];
      results.push({
        component: 'Service Registry',
        status: 'PASS',
        message: 'Service registered and healthy in Consul',
        details: {
          serviceId: service.Service.ID,
          serviceName: service.Service.Service,
          address: service.Service.Address,
          port: service.Service.Port,
        },
      });
      console.log('✅ Service Registry: PASS');
      console.log(`  Service ID: ${service.Service.ID}`);
      console.log(`  Address: ${service.Service.Address}:${service.Service.Port}`);
    } else {
      results.push({
        component: 'Service Registry',
        status: 'FAIL',
        message: 'Service not found in Consul or not healthy',
      });
      console.log('❌ Service Registry: FAIL');
    }
  } catch (error) {
    results.push({
      component: 'Service Registry',
      status: 'WARN',
      message: `Service registry unavailable: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });
    console.log('⚠️  Service Registry: WARN (Consul may not be running)');
  }
}

/**
 * Test distributed tracing headers
 */
async function testDistributedTracing(): Promise<void> {
  console.log('\n🔍 Testing Distributed Tracing...');
  try {
    const correlationId = 'test-correlation-id-12345';
    const response = await axios.get(`${SERVICE_URL}/health`, {
      headers: {
        'X-Correlation-ID': correlationId,
      },
    });
    
    const responseCorrelationId = response.headers['x-correlation-id'];
    const responseSpanId = response.headers['x-span-id'];
    
    if (responseCorrelationId === correlationId && responseSpanId) {
      results.push({
        component: 'Distributed Tracing',
        status: 'PASS',
        message: 'Correlation ID propagated correctly',
        details: {
          sentCorrelationId: correlationId,
          receivedCorrelationId: responseCorrelationId,
          spanId: responseSpanId,
        },
      });
      console.log('✅ Distributed Tracing: PASS');
      console.log(`  Correlation ID: ${responseCorrelationId}`);
      console.log(`  Span ID: ${responseSpanId}`);
    } else {
      results.push({
        component: 'Distributed Tracing',
        status: 'FAIL',
        message: 'Tracing headers not propagated correctly',
      });
      console.log('❌ Distributed Tracing: FAIL');
    }
  } catch (error) {
    results.push({
      component: 'Distributed Tracing',
      status: 'FAIL',
      message: `Tracing test error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });
    console.log('❌ Distributed Tracing: FAIL');
  }
}

/**
 * Test configuration service
 */
async function testConfigurationService(): Promise<void> {
  console.log('\n🔍 Testing Configuration Service...');
  try {
    const response = await axios.get(
      `${CONSUL_URL}/v1/kv/services/${config.serviceRegistry.serviceName}?raw=false`
    );
    
    if (response.status === 200) {
      results.push({
        component: 'Configuration Service',
        status: 'PASS',
        message: 'Configuration service accessible',
      });
      console.log('✅ Configuration Service: PASS');
    } else {
      results.push({
        component: 'Configuration Service',
        status: 'WARN',
        message: 'No configuration found in Consul KV',
      });
      console.log('⚠️  Configuration Service: WARN (No config stored yet)');
    }
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      results.push({
        component: 'Configuration Service',
        status: 'WARN',
        message: 'Configuration service accessible but no config stored',
      });
      console.log('⚠️  Configuration Service: WARN (No config stored yet)');
    } else {
      results.push({
        component: 'Configuration Service',
        status: 'WARN',
        message: `Configuration service unavailable: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.log('⚠️  Configuration Service: WARN (Consul may not be running)');
    }
  }
}

/**
 * Print summary
 */
function printSummary(): void {
  console.log('\n' + '='.repeat(60));
  console.log('VALIDATION SUMMARY');
  console.log('='.repeat(60));
  
  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  const warned = results.filter(r => r.status === 'WARN').length;
  
  console.log(`\nTotal Tests: ${results.length}`);
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`⚠️  Warnings: ${warned}`);
  
  if (failed > 0) {
    console.log('\n❌ VALIDATION FAILED');
    console.log('\nFailed Components:');
    results
      .filter(r => r.status === 'FAIL')
      .forEach(r => {
        console.log(`  - ${r.component}: ${r.message}`);
      });
  } else if (warned > 0) {
    console.log('\n⚠️  VALIDATION PASSED WITH WARNINGS');
    console.log('\nWarnings:');
    results
      .filter(r => r.status === 'WARN')
      .forEach(r => {
        console.log(`  - ${r.component}: ${r.message}`);
      });
  } else {
    console.log('\n✅ ALL VALIDATIONS PASSED');
  }
  
  console.log('\n' + '='.repeat(60));
}

/**
 * Main validation function
 */
async function main(): Promise<void> {
  console.log('🚀 Starting Infrastructure Integration Validation');
  console.log(`Service URL: ${SERVICE_URL}`);
  console.log(`Consul URL: ${CONSUL_URL}`);
  
  await testHealthEndpoint();
  await testMetricsEndpoint();
  await testServiceRegistry();
  await testDistributedTracing();
  await testConfigurationService();
  
  printSummary();
  
  // Exit with appropriate code
  const failed = results.filter(r => r.status === 'FAIL').length;
  process.exit(failed > 0 ? 1 : 0);
}

// Run validation
main().catch(error => {
  console.error('Validation script error:', error);
  process.exit(1);
});
