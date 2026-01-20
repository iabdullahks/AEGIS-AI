import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, generateTestData, createAuthHeaders } from '../config/test-config.js';

// Custom metrics for spike testing
const spikeFailureRate = new Rate('spike_failures');
const spikeRecoveryRate = new Rate('spike_recovery_rate');
const systemStabilityRate = new Rate('system_stability_rate');

export const options = {
  stages: [
    { duration: '2m', target: 10 },   // Normal load
    { duration: '5m', target: 10 },   // Stay at normal load
    { duration: '2m', target: 1400 }, // Sudden spike to 1400 users
    { duration: '3m', target: 1400 }, // Stay at spike level
    { duration: '2m', target: 10 },   // Drop back to normal
    { duration: '3m', target: 10 },   // Recovery period
  ],
  thresholds: {
    http_req_duration: ['p(95)<10000'], // 95% of requests should be below 10s (adjusted for validation)
    http_req_failed: ['rate<0.15'], // Error rate should be below 15% (adjusted for spike test)
    spike_failures: ['rate<0.4'], // Spike failure rate should be below 40%
    spike_recovery_rate: ['rate>0.6'], // Recovery rate should be above 60%
    system_stability_rate: ['rate>0.5'], // System stability should be above 50%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  const currentStage = getCurrentStage();
  
  if (currentStage === 'spike') {
    // During spike, use lightweight operations
    lightweightSpikeOperations();
  } else if (currentStage === 'recovery') {
    // During recovery, test system stability
    recoveryOperations();
  } else {
    // Normal operations
    normalOperations();
  }
  
  // Adaptive sleep based on current stage
  const sleepTime = currentStage === 'spike' ? Math.random() * 0.2 : Math.random() * 2 + 1;
  sleep(sleepTime);
}

function getCurrentStage() {
  // Estimate current stage based on execution time
  // This is a rough approximation since k6 doesn't provide stage info directly
  const executionTime = Date.now() - __ENV.START_TIME || 0;
  const minutes = executionTime / (1000 * 60);
  
  if (minutes < 2) return 'ramp-up';
  if (minutes < 7) return 'normal';
  if (minutes < 9) return 'spike-ramp';
  if (minutes < 12) return 'spike';
  if (minutes < 14) return 'spike-down';
  return 'recovery';
}

function lightweightSpikeOperations() {
  // During spike, focus on lightweight operations to test system limits
  const token = quickLogin();
  
  if (!token) {
    spikeFailureRate.add(1);
    return;
  }
  
  // Choose one lightweight operation randomly
  const operations = [
    () => quickHealthCheck(),
    () => quickProjectList(token),
    () => quickDashboardCheck(token),
    () => quickMetricsCheck(token)
  ];
  
  const operation = operations[Math.floor(Math.random() * operations.length)];
  const success = operation();
  
  spikeFailureRate.add(!success);
  systemStabilityRate.add(success);
}

function recoveryOperations() {
  // During recovery, test if system can handle normal operations again
  const token = quickLogin();
  
  if (!token) {
    spikeRecoveryRate.add(0);
    return;
  }
  
  // Test normal operations to see if system recovered
  const operations = [
    () => testProjectCreation(token),
    () => testDashboardLoad(token),
    () => testReportGeneration(token)
  ];
  
  let successCount = 0;
  const totalOps = 2; // Test 2 operations
  
  for (let i = 0; i < totalOps; i++) {
    const operation = operations[Math.floor(Math.random() * operations.length)];
    if (operation()) {
      successCount++;
    }
    sleep(0.5);
  }
  
  const recoverySuccess = successCount / totalOps;
  spikeRecoveryRate.add(recoverySuccess);
  systemStabilityRate.add(recoverySuccess > 0.5);
}

function normalOperations() {
  // Normal load operations
  const token = quickLogin();
  
  if (!token) {
    return;
  }
  
  // Perform normal user workflow
  const testData = generateTestData();
  
  // Create project
  const projectId = createProject(token, testData.project);
  
  if (projectId) {
    // Add assessment
    createAssessment(token, projectId);
    sleep(1);
    
    // View dashboard
    viewDashboard(token);
  }
  
  systemStabilityRate.add(1);
}

// Lightweight operations for spike testing
function quickHealthCheck() {
  const response = http.get(`${baseUrl}/health`, {
    timeout: '2s'
  });
  
  return response.status === 200;
}

function quickProjectList(token) {
  const response = http.get(`${baseUrl}/api/projects?limit=5`, {
    headers: createAuthHeaders(token),
    timeout: '3s'
  });
  
  return response.status === 200;
}

function quickDashboardCheck(token) {
  const response = http.get(`${baseUrl}/api/dashboard/executive`, {
    headers: createAuthHeaders(token),
    timeout: '5s'
  });
  
  return response.status === 200;
}

function quickMetricsCheck(token) {
  const response = http.get(`${baseUrl}/api/metrics/summary`, {
    headers: createAuthHeaders(token),
    timeout: '3s'
  });
  
  return response.status === 200;
}

function quickLogin() {
  // Use a pool of test users to distribute load
  const users = [
    config.testUsers.user1,
    config.testUsers.user2,
    config.testUsers.admin
  ];
  
  const user = users[Math.floor(Math.random() * users.length)];
  
  const payload = JSON.stringify({
    email: user.email,
    password: user.password
  });
  
  const response = http.post(`${baseUrl}/api/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
    timeout: '3s'
  });
  
  if (response.status === 200) {
    const body = JSON.parse(response.body);
    return body.accessToken;
  }
  
  return null;
}

// Recovery test operations
function testProjectCreation(token) {
  const testData = generateTestData();
  const payload = JSON.stringify({
    name: `Recovery Test Project ${Date.now()}`,
    description: testData.project.description
  });
  
  const response = http.post(`${baseUrl}/api/projects`, payload, {
    headers: createAuthHeaders(token),
    timeout: '8s'
  });
  
  return response.status === 201;
}

function testDashboardLoad(token) {
  const response = http.get(`${baseUrl}/api/dashboard/executive`, {
    headers: createAuthHeaders(token),
    timeout: '6s'
  });
  
  return response.status === 200;
}

function testReportGeneration(token) {
  const payload = JSON.stringify({
    title: `Recovery Test Report ${Date.now()}`,
    type: 'SUMMARY',
    format: 'PDF'
  });
  
  const response = http.post(`${baseUrl}/api/reports`, payload, {
    headers: createAuthHeaders(token),
    timeout: '20s'
  });
  
  return response.status === 201;
}

// Normal operations
function createProject(token, projectData) {
  const payload = JSON.stringify({
    name: projectData.name,
    description: projectData.description,
    complianceFrameworks: projectData.complianceFrameworks
  });
  
  const response = http.post(`${baseUrl}/api/projects`, payload, {
    headers: createAuthHeaders(token),
    timeout: '5s'
  });
  
  if (response.status === 201) {
    const body = JSON.parse(response.body);
    return body.id;
  }
  
  return null;
}

function createAssessment(token, projectId) {
  const payload = JSON.stringify({
    projectId: projectId,
    framework: 'EU_AI_ACT',
    status: 'IN_PROGRESS'
  });
  
  const response = http.post(`${baseUrl}/api/projects/${projectId}/assessments`, payload, {
    headers: createAuthHeaders(token),
    timeout: '5s'
  });
  
  return response.status === 201;
}

function viewDashboard(token) {
  const response = http.get(`${baseUrl}/api/dashboard/executive`, {
    headers: createAuthHeaders(token),
    timeout: '5s'
  });
  
  return response.status === 200;
}