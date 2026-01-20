import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, generateTestData, createAuthHeaders } from '../config/test-config.js';

// Custom metrics
const concurrentUserFailureRate = new Rate('concurrent_user_failures');
const systemOverloadRate = new Rate('system_overload_rate');

export const options = {
  stages: [
    { duration: '2m', target: 50 },  // Ramp up to 50 concurrent users
    { duration: '5m', target: 100 }, // Stay at 100 concurrent users
    { duration: '2m', target: 200 }, // Spike to 200 concurrent users
    { duration: '3m', target: 200 }, // Stay at 200 concurrent users
    { duration: '2m', target: 0 },   // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'], // 95% of requests should be below 5s
    http_req_failed: ['rate<0.1'], // Error rate should be below 10% (higher tolerance for stress test)
    concurrent_user_failures: ['rate<0.05'], // Concurrent user failure rate should be below 5%
    system_overload_rate: ['rate<0.15'], // System overload rate should be below 15%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  const testData = generateTestData();
  
  // Simulate different user behaviors randomly
  const userBehavior = Math.random();
  
  if (userBehavior < 0.3) {
    // 30% - New user registration and project creation
    simulateNewUserWorkflow(testData);
  } else if (userBehavior < 0.6) {
    // 30% - Existing user dashboard and reporting
    simulateExistingUserDashboard();
  } else if (userBehavior < 0.8) {
    // 20% - Project management workflow
    simulateProjectManagementWorkflow();
  } else {
    // 20% - Mixed API usage
    simulateMixedAPIUsage();
  }
  
  sleep(Math.random() * 3 + 1); // Random sleep between 1-4 seconds
}

function simulateNewUserWorkflow(testData) {
  // Register new user
  const registrationSuccess = registerUser(testData.user);
  
  if (!registrationSuccess) {
    concurrentUserFailureRate.add(1);
    return;
  }
  
  sleep(1);
  
  // Login
  const token = loginUser(testData.user);
  
  if (!token) {
    concurrentUserFailureRate.add(1);
    return;
  }
  
  sleep(1);
  
  // Create project
  const projectId = createProject(token, testData.project);
  
  if (projectId) {
    // Create assessment
    createAssessment(token, projectId);
    sleep(1);
    
    // View dashboard
    viewDashboard(token);
  }
}

function simulateExistingUserDashboard() {
  // Login with existing user
  const token = loginUser(config.testUsers.user1);
  
  if (!token) {
    concurrentUserFailureRate.add(1);
    return;
  }
  
  // View executive dashboard
  viewExecutiveDashboard(token);
  sleep(1);
  
  // View operational dashboard
  viewOperationalDashboard(token);
  sleep(1);
  
  // Check activity logs
  viewActivityLogs(token);
  sleep(1);
  
  // View metrics
  viewMetrics(token);
}

function simulateProjectManagementWorkflow() {
  // Login
  const token = loginUser(config.testUsers.user2);
  
  if (!token) {
    concurrentUserFailureRate.add(1);
    return;
  }
  
  // List projects
  listProjects(token);
  sleep(1);
  
  // Create new project
  const testData = generateTestData();
  const projectId = createProject(token, testData.project);
  
  if (projectId) {
    // Add tasks
    createTask(token, projectId);
    sleep(1);
    
    // Update project
    updateProject(token, projectId);
    sleep(1);
    
    // View project details
    viewProject(token, projectId);
  }
}

function simulateMixedAPIUsage() {
  // Login
  const token = loginUser(config.testUsers.user1);
  
  if (!token) {
    concurrentUserFailureRate.add(1);
    return;
  }
  
  // Random API calls
  const apiCalls = [
    () => listProjects(token),
    () => viewDashboard(token),
    () => viewMetrics(token),
    () => viewActivityLogs(token),
    () => listReports(token)
  ];
  
  // Execute 3-5 random API calls
  const numCalls = Math.floor(Math.random() * 3) + 3;
  
  for (let i = 0; i < numCalls; i++) {
    const randomCall = apiCalls[Math.floor(Math.random() * apiCalls.length)];
    randomCall();
    sleep(0.5);
  }
}

// Helper functions
function registerUser(userData) {
  const payload = JSON.stringify({
    email: userData.email,
    password: userData.password,
    firstName: userData.firstName,
    lastName: userData.lastName
  });
  
  const response = http.post(`${baseUrl}/api/auth/register`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  
  const success = response.status === 201;
  systemOverloadRate.add(response.status >= 500);
  
  return success;
}

function loginUser(userData) {
  const payload = JSON.stringify({
    email: userData.email,
    password: userData.password
  });
  
  const response = http.post(`${baseUrl}/api/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  if (response.status === 200) {
    const body = JSON.parse(response.body);
    return body.accessToken;
  }
  
  return null;
}

function createProject(token, projectData) {
  const payload = JSON.stringify({
    name: projectData.name,
    description: projectData.description,
    complianceFrameworks: projectData.complianceFrameworks
  });
  
  const response = http.post(`${baseUrl}/api/projects`, payload, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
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
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 201;
}

function createTask(token, projectId) {
  const payload = JSON.stringify({
    title: `Concurrent Test Task ${Date.now()}`,
    description: 'Task created during concurrent user testing',
    priority: 'MEDIUM'
  });
  
  const response = http.post(`${baseUrl}/api/projects/${projectId}/tasks`, payload, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 201;
}

function viewDashboard(token) {
  const response = http.get(`${baseUrl}/api/dashboard/executive`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function viewExecutiveDashboard(token) {
  const response = http.get(`${baseUrl}/api/dashboard/executive`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function viewOperationalDashboard(token) {
  const response = http.get(`${baseUrl}/api/dashboard/operational`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function viewActivityLogs(token) {
  const response = http.get(`${baseUrl}/api/activity-logs?limit=20`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function viewMetrics(token) {
  const response = http.get(`${baseUrl}/api/metrics/summary`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function listProjects(token) {
  const response = http.get(`${baseUrl}/api/projects`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function updateProject(token, projectId) {
  const payload = JSON.stringify({
    status: 'ACTIVE',
    description: 'Updated during concurrent testing'
  });
  
  const response = http.put(`${baseUrl}/api/projects/${projectId}`, payload, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function viewProject(token, projectId) {
  const response = http.get(`${baseUrl}/api/projects/${projectId}`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}

function listReports(token) {
  const response = http.get(`${baseUrl}/api/reports`, {
    headers: createAuthHeaders(token),
  });
  
  systemOverloadRate.add(response.status >= 500);
  
  return response.status === 200;
}