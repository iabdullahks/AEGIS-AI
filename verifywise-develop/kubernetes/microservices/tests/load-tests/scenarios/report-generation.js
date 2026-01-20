import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, createAuthHeaders } from '../config/test-config.js';

// Custom metrics
const reportGenerationFailureRate = new Rate('report_generation_failures');
const reportDownloadFailureRate = new Rate('report_download_failures');
const templateCreationFailureRate = new Rate('template_creation_failures');

export const options = {
  stages: [
    { duration: '1m', target: 5 },  // Ramp up to 5 users (report generation is resource intensive)
    { duration: '4m', target: 20 }, // Stay at 20 users
    { duration: '1m', target: 0 },  // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<10000'], // 95% of requests should be below 10s (adjusted for validation)
    http_req_failed: ['rate<0.05'], // Error rate should be below 5%
    report_generation_failures: ['rate<0.03'], // Report generation failure rate should be below 3%
    report_download_failures: ['rate<0.02'], // Report download failure rate should be below 2%
    template_creation_failures: ['rate<0.05'], // Template creation failure rate should be below 5%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  // Login first to get authentication token
  const token = loginUser();
  
  if (!token) {
    console.error('Failed to login, skipping report generation tests');
    return;
  }
  
  // Test report template creation
  const templateId = testReportTemplateCreation(token);
  sleep(2);
  
  // Test PDF report generation
  const pdfReportId = testPDFReportGeneration(token, templateId);
  sleep(5); // Wait for report generation
  
  if (pdfReportId) {
    // Test report download
    testReportDownload(token, pdfReportId);
    sleep(2);
  }
  
  // Test DOCX report generation
  const docxReportId = testDOCXReportGeneration(token, templateId);
  sleep(5); // Wait for report generation
  
  if (docxReportId) {
    // Test report download
    testReportDownload(token, docxReportId);
    sleep(2);
  }
  
  // Test report list
  testReportList(token);
  sleep(1);
  
  // Test report templates list
  testReportTemplatesList(token);
  
  sleep(3);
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

function testReportTemplateCreation(token) {
  const payload = JSON.stringify({
    name: `Load Test Template ${Date.now()}`,
    description: 'Report template created during load testing',
    category: 'COMPLIANCE',
    format: 'PDF',
    content: {
      sections: [
        { type: 'header', title: 'Executive Summary' },
        { type: 'metrics', title: 'Key Metrics' },
        { type: 'table', title: 'Project Status' },
        { type: 'chart', title: 'Risk Trends' }
      ]
    }
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/report-templates`, payload, params);
  
  const success = check(response, {
    'template creation status is 201': (r) => r.status === 201,
    'template creation response has template data': (r) => {
      const body = JSON.parse(r.body);
      return body.id && body.name;
    },
  });
  
  templateCreationFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  } else {
    console.error(`Template creation failed: ${response.status} ${response.body}`);
    return null;
  }
}

function testPDFReportGeneration(token, templateId) {
  const payload = JSON.stringify({
    title: `Load Test PDF Report ${Date.now()}`,
    type: 'COMPLIANCE',
    format: 'PDF',
    templateId: templateId,
    parameters: {
      dateRange: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
        end: new Date().toISOString()
      },
      includeCharts: true,
      includeMetrics: true
    }
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/reports`, payload, params);
  
  const success = check(response, {
    'PDF report generation status is 201': (r) => r.status === 201,
    'PDF report generation response has report data': (r) => {
      const body = JSON.parse(r.body);
      return body.id && body.format === 'PDF';
    },
    'PDF report generation response time < 25s': (r) => r.timings.duration < 25000,
  });
  
  reportGenerationFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  } else {
    console.error(`PDF report generation failed: ${response.status} ${response.body}`);
    return null;
  }
}

function testDOCXReportGeneration(token, templateId) {
  const payload = JSON.stringify({
    title: `Load Test DOCX Report ${Date.now()}`,
    type: 'OPERATIONAL',
    format: 'DOCX',
    templateId: templateId,
    parameters: {
      dateRange: {
        start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
        end: new Date().toISOString()
      },
      includeCharts: false,
      includeMetrics: true,
      includeDetails: true
    }
  });
  
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.post(`${baseUrl}/api/reports`, payload, params);
  
  const success = check(response, {
    'DOCX report generation status is 201': (r) => r.status === 201,
    'DOCX report generation response has report data': (r) => {
      const body = JSON.parse(r.body);
      return body.id && body.format === 'DOCX';
    },
    'DOCX report generation response time < 20s': (r) => r.timings.duration < 20000,
  });
  
  reportGenerationFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  } else {
    console.error(`DOCX report generation failed: ${response.status} ${response.body}`);
    return null;
  }
}

function testReportDownload(token, reportId) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/reports/${reportId}/download`, params);
  
  const success = check(response, {
    'report download status is 200': (r) => r.status === 200,
    'report download has content': (r) => r.body && r.body.length > 0,
    'report download response time < 10s': (r) => r.timings.duration < 10000,
  });
  
  reportDownloadFailureRate.add(!success);
  
  if (!success) {
    console.error(`Report download failed: ${response.status}`);
  }
}

function testReportList(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/reports?limit=20&offset=0`, params);
  
  check(response, {
    'report list status is 200': (r) => r.status === 200,
    'report list response has reports array': (r) => {
      const body = JSON.parse(r.body);
      return body.reports && Array.isArray(body.reports);
    },
    'report list response time < 2s': (r) => r.timings.duration < 2000,
  });
}

function testReportTemplatesList(token) {
  const params = {
    headers: createAuthHeaders(token),
  };
  
  const response = http.get(`${baseUrl}/api/report-templates`, params);
  
  check(response, {
    'report templates list status is 200': (r) => r.status === 200,
    'report templates list response has templates array': (r) => {
      const body = JSON.parse(r.body);
      return Array.isArray(body);
    },
    'report templates list response time < 1s': (r) => r.timings.duration < 1000,
  });
}