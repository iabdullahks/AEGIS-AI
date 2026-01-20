// Load test configuration
export const config = {
  // Base URLs for different environments
  baseUrls: {
    development: 'http://localhost:8080',
    staging: 'https://staging-api.verifywise.com',
    production: 'https://api.verifywise.com'
  },
  
  // Get current environment (default to development)
  environment: __ENV.ENVIRONMENT || 'development',
  
  // Test data
  testUsers: {
    admin: {
      email: 'admin@verifywise.com',
      password: 'admin123'
    },
    user1: {
      email: 'user1@verifywise.com',
      password: 'user123'
    },
    user2: {
      email: 'user2@verifywise.com',
      password: 'user123'
    }
  },
  
  // Performance thresholds
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% of requests should be below 2s
    http_req_failed: ['rate<0.05'], // Error rate should be below 5%
    http_reqs: ['rate>10'], // Request rate should be above 10 RPS
  },
  
  // Load test scenarios
  scenarios: {
    light_load: {
      vus: 10,
      duration: '30s'
    },
    normal_load: {
      vus: 50,
      duration: '60s'
    },
    heavy_load: {
      vus: 100,
      duration: '120s'
    },
    stress_load: {
      vus: 200,
      duration: '300s'
    }
  }
};

// Helper function to get base URL
export function getBaseUrl() {
  return config.baseUrls[config.environment];
}

// Helper function to generate random test data
export function generateTestData() {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  
  return {
    project: {
      name: `Load Test Project ${timestamp}-${random}`,
      description: `Project created during load test at ${new Date().toISOString()}`,
      complianceFrameworks: ['EU_AI_ACT', 'ISO_42001']
    },
    user: {
      email: `loadtest-${timestamp}-${random}@verifywise.com`,
      firstName: `LoadTest`,
      lastName: `User${random}`,
      password: 'LoadTest123!'
    },
    risk: {
      title: `Load Test Risk ${timestamp}-${random}`,
      description: `Risk identified during load test`,
      category: 'TECHNICAL',
      severity: 'MEDIUM',
      likelihood: 'MEDIUM'
    },
    model: {
      name: `Load Test Model ${timestamp}-${random}`,
      description: `AI model registered during load test`,
      type: 'CLASSIFICATION',
      framework: 'tensorflow',
      version: '1.0.0'
    }
  };
}

// Helper function to create authentication headers
export function createAuthHeaders(token) {
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
}