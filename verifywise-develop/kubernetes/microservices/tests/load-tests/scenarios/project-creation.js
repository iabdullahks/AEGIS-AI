import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, generateTestData, createAuthHeaders } from '../config/test-config.js';

// Custom metrics
const projectCreationFailureRate = new Rate('project_creation_failures');
const assessmentCreationFailureRate = new Rate('assessment_creation_failures');
const taskCreationFailureRate = new Rate('task_creation_failures');

export const options = {
  stages: [
    { duration: '1m', target: 10 }, // Ramp up to 10 users
    { duration: '3m', target: 30 }, // Stay at 30 users
    { duration: '1m', target: 0 },  // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'], // 95% of requests should be below 5s
    http_req_failed: ['rate<0.05'], // Error rate should be below 5%
    project_creation_failures: ['rate<0.02'], // Project creation failure rate should be below 2%
    assessment_creation_failures: ['rate<0.03'], // Assessment creation failure rate should be below 3%
    task_creation_failures: ['rate<0.03'], // Task creation failure rate should be below 3%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  // Login first to get authentication token
  const token = loginUser();
  
  if (!token) {
    console.error('Failed to login, skipping project creation tests');
    return;
  }
  
  const testData = generateTestData();
  
  // Test project creation
  const projectId = testProjectCreation(token, testData.project);
  sleep(1);
  
  if (projectId) {
    // Test assessment creation
    const assessmentId = testAssessmentCreation(token, projectId);
    sleep(1);
    
    // Test task creation
    testTaskCreation(token, projectId);
    sleep(1);
    
    // Test project retrieval
    testProjectRetrieval(token, projectId);
    sleep(1);
    
    // Test project update
    testProjectUpdate(token, projectId, testData.project);
    sleep(1);
    
    // Test project list
    testProjectList(token);
  }
  
  sleep(2);
}

function loginUser() {
  const payload = JSON.stringify({
    email: config.testUsers.user1.email,
    password: config.testUsers.user1.password
  });
  
  const params = {
    headers: { 'Content-Type': 'application/json' },
  };
  
  const response = http.post(`${baseUrl}/api/auth/login`, payload, params);
  
  if (response.status === 200) {
    const body = JSON.parse(response.body);
    return body.accessToken;
  }
  
  return null;
}

function testProjectCreation(token, projectData) {
  const payload = JSON.stringify({
    name: projectData.name,
    description: projectData.description,
    complianceFrameworks: projectData.complianceFrameworks,
    startDate: new Date().toISOString().split('T')[0]
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/projects`, payload, params);
  
  const success = check(response, {
    'project creation status is 201': (r) => r.status === 201,
    'project creation response has project data': (r) => {
      const body = JSON.parse(r.body);
      return body.id && body.name === projectData.name;
    },
  });
  
  projectCreationFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  } else {
    console.error(`Project creation failed: ${response.status} ${response.body}`);
    return null;
  }
}

function testAssessmentCreation(token, projectId) {
  const payload = JSON.stringify({
    projectId: projectId,
    framework: 'EU_AI_ACT',
    status: 'IN_PROGRESS'
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/projects/${projectId}/assessments`, payload, params);
  
  const success = check(response, {
    'assessment creation status is 201': (r) => r.status === 201,
    'assessment creation response has assessment data': (r) => {
      const body = JSON.parse(r.body);
      return body.id && body.projectId === projectId;
    },
  });
  
  assessmentCreationFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  } else {
    console.error(`Assessment creation failed: ${response.status} ${response.body}`);
    return null;
  }
}

function testTaskCreation(token, projectId) {
  const testData = generateTestData();
  const payload = JSON.stringify({
    projectId: projectId,
    title: `Load Test Task ${Date.now()}`,
    description: 'Task created during load testing',
    priority: 'MEDIUM',
    status: 'TODO',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // 7 days from now
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/projects/${projectId}/tasks`, payload, params);
  
  const success = check(response, {
    'task creation status is 201': (r) => r.status === 201,
    'task creation response has task data': (r) => {
      const body = JSON.parse(r.body);
      return body.id && body.projectId === projectId;
    },
  });
  
  taskCreationFailureRate.add(!success);
  
  if (!success) {
    console.error(`Task creation failed: ${response.status} ${response.body}`);
  }
}

function testProjectRetrieval(token, projectId) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/projects/${projectId}`, params);
  
  check(response, {
    'project retrieval status is 200': (r) => r.status === 200,
    'project retrieval response has project data': (r) => {
      const body = JSON.parse(r.body);
      return body.id === projectId;
    },
  });
}

function testProjectUpdate(token, projectId, projectData) {
  const payload = JSON.stringify({
    name: `${projectData.name} - Updated`,
    description: `${projectData.description} - Updated during load test`,
    status: 'ACTIVE'
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.put(`${baseUrl}/api/projects/${projectId}`, payload, params);
  
  check(response, {
    'project update status is 200': (r) => r.status === 200,
    'project update response has updated data': (r) => {
      const body = JSON.parse(r.body);
      return body.name.includes('Updated');
    },
  });
}

function testProjectList(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/projects?limit=10&offset=0`, params);
  
  check(response, {
    'project list status is 200': (r) => r.status === 200,
    'project list response has projects array': (r) => {
      const body = JSON.parse(r.body);
      return Array.isArray(body.projects);
    },
  });
}