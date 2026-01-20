import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, generateTestData, createAuthHeaders } from '../config/test-config.js';

// Custom metrics for stress testing
const stressFailureRate = new Rate('stress_failures');
const systemBreakdownRate = new Rate('system_breakdown_rate');
const recoveryRate = new Rate('recovery_rate');

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Ramp up to normal load
    { duration: '5m', target: 200 },  // Increase to high load
    { duration: '5m', target: 300 },  // Push to stress level
    { duration: '5m', target: 400 },  // Maximum stress
    { duration: '10m', target: 400 }, // Sustain maximum stress
    { duration: '3m', target: 200 },  // Scale back
    { duration: '2m', target: 0 },    // Recovery
  ],
  thresholds: {
    http_req_duration: ['p(95)<10000'], // 95% of requests should be below 10s (relaxed for stress)
    http_req_failed: ['rate<0.2'], // Error rate should be below 20% (high tolerance for stress)
    stress_failures: ['rate<0.3'], // Stress failure rate should be below 30%
    system_breakdown_rate: ['rate<0.1'], // System breakdown rate should be below 10%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  const testData = generateTestData();
  
  // Simulate high-stress user behavior
  const stressScenario = Math.random();
  
  if (stressScenario < 0.4) {
    // 40% - Rapid API calls
    rapidAPICalls();
  } else if (stressScenario < 0.7) {
    // 30% - Resource-intensive operations
    resourceIntensiveOperations();
  } else {
    // 30% - Mixed high-load scenario
    mixedHighLoadScenario(testData);
  }
  
  // Minimal sleep to maintain high load
  sleep(Math.random() * 0.5);
}

function rapidAPICalls() {
  // Login once and reuse token
  const token = quickLogin();
  
  if (!token) {
    stressFailureRate.add(1);
    return;
  }
  
  // Make rapid successive API calls
  const apiEndpoints = [
    '/api/projects',
    '/api/dashboard/executive',
    '/api/dashboard/operational',
    '/api/metrics/summary',
    '/api/activity-logs',
    '/api/reports'
  ];
  
  // Make 10-15 rapid calls
  const numCalls = Math.floor(Math.random() * 6) + 10;
  
  for (let i = 0; i < numCalls; i++) {
    const endpoint = apiEndpoints[Math.floor(Math.random() * apiEndpoints.length)];
    
    const response = http.get(`${baseUrl}${endpoint}`, {
      headers: createAuthHeaders(token),
    });
    
    const isFailure = response.status >= 400;
    const isSystemError = response.status >= 500;
    
    stressFailureRate.add(isFailure);
    systemBreakdownRate.add(isSystemError);
    
    // Check if system is recovering
    if (response.status === 200) {
      recoveryRate.add(1);
    } else {
      recoveryRate.add(0);
    }
    
    // Very short sleep between calls
    sleep(0.1);
  }
}

function resourceIntensiveOperations() {
  const token = quickLogin();
  
  if (!token) {
    stressFailureRate.add(1);
    return;
  }
  
  // Perform resource-intensive operations simultaneously
  const operations = [
    () => generateLargeReport(token),
    () => complexDashboardQuery(token),
    () => bulkProjectCreation(token),
    () => heavyMetricsQuery(token)
  ];
  
  // Execute 2-3 operations concurrently (simulated)
  const numOps = Math.floor(Math.random() * 2) + 2;
  
  for (let i = 0; i < numOps; i++) {
    const operation = operations[Math.floor(Math.random() * operations.length)];
    operation();
    sleep(0.2); // Minimal delay between operations
  }
}

function mixedHighLoadScenario(testData) {
  // Simulate a user doing everything at once
  const token = quickLogin();
  
  if (!token) {
    stressFailureRate.add(1);
    return;
  }
  
  // Create multiple projects rapidly
  for (let i = 0; i < 3; i++) {
    createProjectQuick(token, testData.project);
    sleep(0.1);
  }
  
  // Access multiple dashboards
  accessAllDashboards(token);
  
  // Generate report
  generateQuickReport(token);
  
  // Check all metrics
  checkAllMetrics(token);
}

// Helper functions optimized for stress testing
function quickLogin() {
  const users = [config.testUsers.user1, config.testUsers.user2, config.testUsers.admin];
  const user = users[Math.floor(Math.random() * users.length)];
  
  const payload = JSON.stringify({
    email: user.email,
    password: user.password
  });
  
  const response = http.post(`${baseUrl}/api/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
    timeout: '5s' // Shorter timeout for stress test
  });
  
  if (response.status === 200) {
    const body = JSON.parse(response.body);
    return body.accessToken;
  }
  
  return null;
}

function generateLargeReport(token) {
  const payload = JSON.stringify({
    title: `Stress Test Large Report ${Date.now()}`,
    type: 'COMPREHENSIVE',
    format: 'PDF',
    parameters: {
      dateRange: {
        start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), // 90 days
        end: new Date().toISOString()
      },
      includeCharts: true,
      includeMetrics: true,
      includeDetails: true,
      includeAttachments: true
    }
  });
  
  const response = http.post(`${baseUrl}/api/reports`, payload, {
    headers: createAuthHeaders(token),
    timeout: '30s'
  });
  
  const isFailure = response.status >= 400;
  const isSystemError = response.status >= 500;
  
  stressFailureRate.add(isFailure);
  systemBreakdownRate.add(isSystemError);
}

function complexDashboardQuery(token) {
  // Request dashboard with complex parameters
  const params = new URLSearchParams({
    timeRange: '90d',
    includeCharts: 'true',
    includeMetrics: 'true',
    includeBreakdown: 'true',
    groupBy: 'project,risk,compliance'
  });
  
  const response = http.get(`${baseUrl}/api/dashboard/executive?${params}`, {
    headers: createAuthHeaders(token),
    timeout: '10s'
  });
  
  const isFailure = response.status >= 400;
  const isSystemError = response.status >= 500;
  
  stressFailureRate.add(isFailure);
  systemBreakdownRate.add(isSystemError);
}

function bulkProjectCreation(token) {
  // Create multiple projects in quick succession
  for (let i = 0; i < 5; i++) {
    const testData = generateTestData();
    const payload = JSON.stringify({
      name: `${testData.project.name} - Bulk ${i}`,
      description: testData.project.description,
      complianceFrameworks: testData.project.complianceFrameworks
    });
    
    const response = http.post(`${baseUrl}/api/projects`, payload, {
      headers: createAuthHeaders(token),
      timeout: '5s'
    });
    
    const isFailure = response.status >= 400;
    const isSystemError = response.status >= 500;
    
    stressFailureRate.add(isFailure);
    systemBreakdownRate.add(isSystemError);
    
    sleep(0.05); // Very short delay
  }
}

function heavyMetricsQuery(token) {
  // Request comprehensive metrics
  const metricTypes = ['projects', 'risks', 'assessments', 'models', 'policies', 'users'];
  
  metricTypes.forEach(type => {
    const response = http.get(`${baseUrl}/api/metrics/${type}?detailed=true&timeRange=1y`, {
      headers: createAuthHeaders(token),
      timeout: '8s'
    });
    
    const isFailure = response.status >= 400;
    const isSystemError = response.status >= 500;
    
    stressFailureRate.add(isFailure);
    systemBreakdownRate.add(isSystemError);
  });
}

function createProjectQuick(token, projectData) {
  const payload = JSON.stringify({
    name: `${projectData.name} - Quick`,
    description: projectData.description
  });
  
  const response = http.post(`${baseUrl}/api/projects`, payload, {
    headers: createAuthHeaders(token),
    timeout: '3s'
  });
  
  const isFailure = response.status >= 400;
  stressFailureRate.add(isFailure);
}

function accessAllDashboards(token) {
  const dashboards = [
    '/api/dashboard/executive',
    '/api/dashboard/operational'
  ];
  
  dashboards.forEach(dashboard => {
    const response = http.get(`${baseUrl}${dashboard}`, {
      headers: createAuthHeaders(token),
      timeout: '5s'
    });
    
    const isFailure = response.status >= 400;
    stressFailureRate.add(isFailure);
  });
}

function generateQuickReport(token) {
  const payload = JSON.stringify({
    title: `Quick Stress Report ${Date.now()}`,
    type: 'SUMMARY',
    format: 'PDF'
  });
  
  const response = http.post(`${baseUrl}/api/reports`, payload, {
    headers: createAuthHeaders(token),
    timeout: '15s'
  });
  
  const isFailure = response.status >= 400;
  stressFailureRate.add(isFailure);
}

function checkAllMetrics(token) {
  const response = http.get(`${baseUrl}/api/metrics/summary`, {
    headers: createAuthHeaders(token),
    timeout: '3s'
  });
  
  const isFailure = response.status >= 400;
  stressFailureRate.add(isFailure);
}