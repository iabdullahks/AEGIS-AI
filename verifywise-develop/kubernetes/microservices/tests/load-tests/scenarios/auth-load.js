import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, generateTestData, createAuthHeaders } from '../config/test-config.js';

// Custom metrics
const loginFailureRate = new Rate('login_failures');
const registrationFailureRate = new Rate('registration_failures');
const tokenRefreshFailureRate = new Rate('token_refresh_failures');

export const options = {
  stages: [
    { duration: '2m', target: 20 }, // Ramp up to 20 users
    { duration: '5m', target: 50 }, // Stay at 50 users
    { duration: '2m', target: 0 },  // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // 95% of requests should be below 3s
    http_req_failed: ['rate<0.05'], // Error rate should be below 5%
    login_failures: ['rate<0.02'], // Login failure rate should be below 2%
    registration_failures: ['rate<0.05'], // Registration failure rate should be below 5%
    token_refresh_failures: ['rate<0.01'], // Token refresh failure rate should be below 1%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  const testData = generateTestData();
  
  // Test user registration
  testUserRegistration(testData.user);
  sleep(1);
  
  // Test user login
  const token = testUserLogin(testData.user);
  sleep(1);
  
  if (token) {
    // Test token refresh
    testTokenRefresh(token);
    sleep(1);
    
    // Test user profile access
    testUserProfile(token);
    sleep(1);
    
    // Test logout
    testUserLogout(token);
  }
  
  sleep(2);
}

function testUserRegistration(userData) {
  const payload = JSON.stringify({
    email: userData.email,
    password: userData.password,
    firstName: userData.firstName,
    lastName: userData.lastName
  });
  
  const params = {
    headers: { 'Content-Type': 'application/json' },
  };
  
  const response = http.post(`${baseUrl}/api/auth/register`, payload, params);
  
  const success = check(response, {
    'registration status is 201': (r) => r.status === 201,
    'registration response has user data': (r) => {
      const body = JSON.parse(r.body);
      return body.user && body.user.email === userData.email;
    },
  });
  
  registrationFailureRate.add(!success);
  
  if (!success) {
    console.error(`Registration failed for ${userData.email}: ${response.status} ${response.body}`);
  }
}

function testUserLogin(userData) {
  const payload = JSON.stringify({
    email: userData.email,
    password: userData.password
  });
  
  const params = {
    headers: { 'Content-Type': 'application/json' },
  };
  
  const response = http.post(`${baseUrl}/api/auth/login`, payload, params);
  
  const success = check(response, {
    'login status is 200': (r) => r.status === 200,
    'login response has token': (r) => {
      const body = JSON.parse(r.body);
      return body.accessToken && body.accessToken.length > 0;
    },
  });
  
  loginFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.accessToken;
  } else {
    console.error(`Login failed for ${userData.email}: ${response.status} ${response.body}`);
    return null;
  }
}

function testTokenRefresh(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/auth/refresh`, null, params);
  
  const success = check(response, {
    'token refresh status is 200': (r) => r.status === 200,
    'token refresh response has new token': (r) => {
      const body = JSON.parse(r.body);
      return body.accessToken && body.accessToken.length > 0;
    },
  });
  
  tokenRefreshFailureRate.add(!success);
  
  if (!success) {
    console.error(`Token refresh failed: ${response.status} ${response.body}`);
  }
}

function testUserProfile(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/users/profile`, params);
  
  check(response, {
    'profile access status is 200': (r) => r.status === 200,
    'profile response has user data': (r) => {
      const body = JSON.parse(r.body);
      return body.email && body.firstName && body.lastName;
    },
  });
}

function testUserLogout(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/auth/logout`, null, params);
  
  check(response, {
    'logout status is 200': (r) => r.status === 200,
  });
}