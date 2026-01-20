import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, createAuthHeaders } from '../config/test-config.js';

// Custom metrics
const dashboardLoadFailureRate = new Rate('dashboard_load_failures');
const metricsLoadFailureRate = new Rate('metrics_load_failures');
const activityLogFailureRate = new Rate('activity_log_failures');

export const options = {
  stages: [
    { duration: '2m', target: 50 },  // Ramp up to 50 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 150 }, // Spike to 150 users
    { duration: '1m', target: 100 }, // Back to 100 users
    { duration: '2m', target: 0 },   // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // 95% of requests should be below 3s
    http_req_failed: ['rate<0.05'], // Error rate should be below 5%
    dashboard_load_failures: ['rate<0.02'], // Dashboard load failure rate should be below 2%
    metrics_load_failures: ['rate<0.03'], // Metrics load failure rate should be below 3%
    activity_log_failures: ['rate<0.03'], // Activity log failure rate should be below 3%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  // Login first to get authentication token
  const token = loginUser();
  
  if (!token) {
    console.error('Failed to login, skipping dashboard load tests');
    return;
  }
  
  // Test executive dashboard
  testExecutiveDashboard(token);
  sleep(1);
  
  // Test operational dashboard
  testOperationalDashboard(token);
  sleep(1);
  
  // Test metrics endpoints
  testMetricsEndpoints(token);
  sleep(1);
  
  // Test activity logs
  testActivityLogs(token);
  sleep(1);
  
  // Test custom dashboard
  testCustomDashboard(token);
  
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

function testExecutiveDashboard(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/dashboard/executive`, params);
  
  const success = check(response, {
    'executive dashboard status is 200': (r) => r.status === 200,
    'executive dashboard has required metrics': (r) => {
      const body = JSON.parse(r.body);
      return body.totalProjects !== undefined && 
             body.activeRisks !== undefined && 
             body.complianceScore !== undefined &&
             body.recentIncidents !== undefined;
    },
    'executive dashboard response time < 2s': (r) => r.timings.duration < 2000,
  });
  
  dashboardLoadFailureRate.add(!success);
  
  if (!success) {
    console.error(`Executive dashboard load failed: ${response.status} ${response.body}`);
  }
}

function testOperationalDashboard(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/dashboard/operational`, params);
  
  const success = check(response, {
    'operational dashboard status is 200': (r) => r.status === 200,
    'operational dashboard has required data': (r) => {
      const body = JSON.parse(r.body);
      return body.activeProjects !== undefined && 
             body.pendingTasks !== undefined && 
             body.recentAssessments !== undefined;
    },
    'operational dashboard response time < 2s': (r) => r.timings.duration < 2000,
  });
  
  dashboardLoadFailureRate.add(!success);
  
  if (!success) {
    console.error(`Operational dashboard load failed: ${response.status} ${response.body}`);
  }
}

function testMetricsEndpoints(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  // Test summary metrics
  const summaryResponse = http.get(`${baseUrl}/api/metrics/summary`, params);
  
  const summarySuccess = check(summaryResponse, {
    'metrics summary status is 200': (r) => r.status === 200,
    'metrics summary has data': (r) => {
      const body = JSON.parse(r.body);
      return body.totalUsers !== undefined && body.totalProjects !== undefined;
    },
  });
  
  metricsLoadFailureRate.add(!summarySuccess);
  
  // Test specific metric types
  const metricTypes = ['projects', 'risks', 'assessments', 'models'];
  
  metricTypes.forEach(type => {
    const response = http.get(`${baseUrl}/api/metrics/${type}`, params);
    
    const success = check(response, {
      [`${type} metrics status is 200`]: (r) => r.status === 200,
      [`${type} metrics has data`]: (r) => {
        const body = JSON.parse(r.body);
        return Array.isArray(body) || typeof body === 'object';
      },
    });
    
    metricsLoadFailureRate.add(!success);
  });
}

function testActivityLogs(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  // Test general activity logs
  const response = http.get(`${baseUrl}/api/activity-logs?limit=50&offset=0`, params);
  
  const success = check(response, {
    'activity logs status is 200': (r) => r.status === 200,
    'activity logs has data': (r) => {
      const body = JSON.parse(r.body);
      return body.logs && Array.isArray(body.logs);
    },
    'activity logs response time < 1.5s': (r) => r.timings.duration < 1500,
  });
  
  activityLogFailureRate.add(!success);
  
  // Test entity-specific activity logs
  const entityTypes = ['project', 'risk', 'model', 'policy'];
  
  entityTypes.forEach(entityType => {
    const entityResponse = http.get(`${baseUrl}/api/activity-logs/${entityType}/test-id`, params);
    
    // Note: This might return 404 if entity doesn't exist, which is acceptable
    check(entityResponse, {
      [`${entityType} activity logs status is 200 or 404`]: (r) => r.status === 200 || r.status === 404,
    });
  });
}

function testCustomDashboard(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const testData = generateTestData();
  
  // Test custom dashboard creation
  const createPayload = JSON.stringify({
    name: `Load Test Dashboard ${Date.now()}`,
    config: {
      widgets: [
        { type: 'metric', title: 'Total Projects', metric: 'projects.total' },
        { type: 'chart', title: 'Risk Trends', metric: 'risks.trend' }
      ]
    }
  });
  
  const createResponse = http.post(`${baseUrl}/api/dashboard/custom`, createPayload, params);
  
  const createSuccess = check(createResponse, {
    'custom dashboard creation status is 201': (r) => r.status === 201,
    'custom dashboard creation has id': (r) => {
      const body = JSON.parse(r.body);
      return body.id !== undefined;
    },
  });
  
  if (createSuccess) {
    const body = JSON.parse(createResponse.body);
    const dashboardId = body.id;
    
    // Test custom dashboard retrieval
    const getResponse = http.get(`${baseUrl}/api/dashboard/custom/${dashboardId}`, params);
    
    check(getResponse, {
      'custom dashboard retrieval status is 200': (r) => r.status === 200,
      'custom dashboard retrieval has config': (r) => {
        const body = JSON.parse(r.body);
        return body.config && body.config.widgets;
      },
    });
  }
  
  dashboardLoadFailureRate.add(!createSuccess);
}