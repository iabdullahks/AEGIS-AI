#!/usr/bin/env ts-node

/**
 * Quick Backward Compatibility Check
 * 
 * A lightweight version of the backward compatibility tests for quick validation.
 * This script performs basic checks without requiring full infrastructure setup.
 */

import axios from 'axios';

async function quickCompatibilityCheck() {
  const API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:8080';
  
  console.log('🔍 Quick Backward Compatibility Check');
  console.log(`API Gateway URL: ${API_GATEWAY_URL}`);
  console.log('');

  const client = axios.create({
    baseURL: API_GATEWAY_URL,
    timeout: 10000,
    validateStatus: () => true
  });

  // Test basic endpoints
  const endpoints = [
    { path: '/health', description: 'Health check' },
    { path: '/api/auth/login', method: 'POST', description: 'Auth endpoint', data: {} },
    { path: '/api/users', description: 'Users endpoint' },
    { path: '/api/projects', description: 'Projects endpoint' },
    { path: '/api/nonexistent', description: 'Non-existent endpoint (should be 404)' }
  ];

  let passedTests = 0;
  let totalTests = endpoints.length;

  for (const endpoint of endpoints) {
    try {
      const startTime = Date.now();
      let response;
      
      if (endpoint.method === 'POST') {
        response = await client.post(endpoint.path, endpoint.data || {});
      } else {
        response = await client.get(endpoint.path);
      }
      
      const responseTime = Date.now() - startTime;
      
      // Basic validation
      const isHealthy = endpoint.path === '/health' ? response.status === 200 : response.status < 500;
      const is404Expected = endpoint.path.includes('nonexistent') ? response.status === 404 : true;
      
      if (isHealthy && is404Expected) {
        console.log(`✅ ${endpoint.path}: ${response.status} (${responseTime}ms) - ${endpoint.description}`);
        passedTests++;
      } else {
        console.log(`❌ ${endpoint.path}: ${response.status} (${responseTime}ms) - ${endpoint.description}`);
      }
    } catch (error: any) {
      console.log(`❌ ${endpoint.path}: ERROR - ${error.message}`);
    }
  }

  console.log('');
  console.log(`📊 Results: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 Quick compatibility check passed!');
    process.exit(0);
  } else {
    console.log('❌ Some compatibility issues detected');
    process.exit(1);
  }
}

if (require.main === module) {
  quickCompatibilityCheck().catch(error => {
    console.error('❌ Quick compatibility check failed:', error);
    process.exit(1);
  });
}