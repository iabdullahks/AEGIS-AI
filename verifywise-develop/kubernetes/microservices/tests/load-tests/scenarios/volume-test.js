import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { config, getBaseUrl, generateTestData, createAuthHeaders } from '../config/test-config.js';

// Custom metrics for volume testing
const volumeFailureRate = new Rate('volume_failures');
const dataIntegrityRate = new Rate('data_integrity_rate');
const performanceDegradationRate = new Rate('performance_degradation_rate');

export const options = {
  stages: [
    { duration: '5m', target: 50 },   // Ramp up to 50 users
    { duration: '10m', target: 50 },  // Sustain 50 users for extended period
  ],
  thresholds: {
    http_req_duration: ['p(95)<8000'], // 95% of requests should be below 8s
    http_req_failed: ['rate<0.05'], // Error rate should be below 5%
    volume_failures: ['rate<0.03'], // Volume failure rate should be below 3%
    data_integrity_rate: ['rate>0.95'], // Data integrity should be above 95%
    performance_degradation_rate: ['rate<0.1'], // Performance degradation should be below 10%
  },
};

const baseUrl = getBaseUrl();

export default function () {
  // Volume testing focuses on creating large amounts of data over time
  const token = loginUser();
  
  if (!token) {
    volumeFailureRate.add(1);
    return;
  }
  
  // Create substantial amounts of data
  const volumeScenario = Math.random();
  
  if (volumeScenario < 0.3) {
    // 30% - Create multiple projects with full data
    createProjectsWithFullData(token);
  } else if (volumeScenario < 0.6) {
    // 30% - Create comprehensive reports
    createComprehensiveReports(token);
  } else {
    // 40% - Mixed volume operations
    mixedVolumeOperations(token);
  }
  
  sleep(Math.random() * 3 + 2); // 2-5 seconds sleep
}

function loginUser() {
  const payload = JSON.stringify({
    email: config.testUsers.user1.email,
    password: config.testUsers.user1.password
  });
  
  const response = http.post(`${baseUrl}/api/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  
  if (response.status === 200) {
    const body = JSON.parse(response.body);
    return body.accessToken;
  }
  
  return null;
}

function createProjectsWithFullData(token) {
  const testData = generateTestData();
  
  // Create project
  const projectId = createProject(token, testData.project);
  
  if (!projectId) {
    volumeFailureRate.add(1);
    return;
  }
  
  // Add multiple assessments
  for (let i = 0; i < 3; i++) {
    const assessmentId = createAssessment(token, projectId, ['EU_AI_ACT', 'ISO_42001', 'NIST_AI_RMF'][i]);
    
    if (assessmentId) {
      // Add detailed assessment data
      addAssessmentDetails(token, assessmentId);
    }
    
    sleep(0.5);
  }
  
  // Add multiple tasks
  for (let i = 0; i < 5; i++) {
    createTask(token, projectId, i);
    sleep(0.3);
  }
  
  // Add multiple risks
  for (let i = 0; i < 4; i++) {
    createRisk(token, projectId, i);
    sleep(0.3);
  }
  
  // Add models
  for (let i = 0; i < 2; i++) {
    createModel(token, projectId, i);
    sleep(0.5);
  }
  
  // Verify data integrity
  verifyProjectDataIntegrity(token, projectId);
}

function createComprehensiveReports(token) {
  // Create multiple comprehensive reports
  const reportTypes = ['COMPLIANCE', 'OPERATIONAL', 'EXECUTIVE', 'TECHNICAL'];
  const formats = ['PDF', 'DOCX'];
  
  for (let i = 0; i < 3; i++) {
    const reportType = reportTypes[Math.floor(Math.random() * reportTypes.length)];
    const format = formats[Math.floor(Math.random() * formats.length)];
    
    const reportId = createComprehensiveReport(token, reportType, format, i);
    
    if (reportId) {
      // Wait for report generation and then download
      sleep(10); // Wait for generation
      downloadReport(token, reportId);
    }
    
    sleep(2);
  }
}

function mixedVolumeOperations(token) {
  // Perform a mix of operations that generate substantial data
  
  // Create project with data
  const testData = generateTestData();
  const projectId = createProject(token, testData.project);
  
  if (projectId) {
    // Add assessment
    const assessmentId = createAssessment(token, projectId, 'EU_AI_ACT');
    
    // Add tasks
    for (let i = 0; i < 3; i++) {
      createTask(token, projectId, i);
      sleep(0.2);
    }
    
    // Generate activity logs by updating project multiple times
    for (let i = 0; i < 5; i++) {
      updateProject(token, projectId, i);
      sleep(0.3);
    }
    
    // Create report
    createComprehensiveReport(token, 'OPERATIONAL', 'PDF', 0);
    
    // Check metrics to ensure data is being processed
    checkMetricsAfterOperations(token);
  }
}

// Helper functions for volume testing
function createProject(token, projectData) {
  const payload = JSON.stringify({
    name: `${projectData.name} - Volume Test`,
    description: `${projectData.description} - Created during volume testing with extensive data`,
    complianceFrameworks: projectData.complianceFrameworks,
    startDate: new Date().toISOString().split('T')[0],
    metadata: {
      testType: 'volume',
      createdAt: new Date().toISOString(),
      dataSize: 'large'
    }
  });
  
  const response = http.post(`${baseUrl}/api/projects`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 201;
  volumeFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  }
  
  return null;
}

function createAssessment(token, projectId, framework) {
  const payload = JSON.stringify({
    projectId: projectId,
    framework: framework,
    status: 'IN_PROGRESS',
    questions: generateLargeQuestionSet(framework),
    metadata: {
      testType: 'volume',
      questionCount: 50
    }
  });
  
  const response = http.post(`${baseUrl}/api/projects/${projectId}/assessments`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 201;
  volumeFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  }
  
  return null;
}

function addAssessmentDetails(token, assessmentId) {
  // Add detailed answers to assessment
  const payload = JSON.stringify({
    answers: generateDetailedAnswers(),
    completionPercentage: Math.floor(Math.random() * 100),
    notes: 'Detailed assessment completed during volume testing with comprehensive answers and documentation.'
  });
  
  const response = http.put(`${baseUrl}/api/assessments/${assessmentId}`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 200;
  volumeFailureRate.add(!success);
}

function createTask(token, projectId, index) {
  const payload = JSON.stringify({
    projectId: projectId,
    title: `Volume Test Task ${index + 1} - ${Date.now()}`,
    description: `Detailed task description for volume testing. This task contains substantial text content to test data handling capabilities. Task index: ${index}`,
    priority: ['LOW', 'MEDIUM', 'HIGH'][Math.floor(Math.random() * 3)],
    status: ['TODO', 'IN_PROGRESS', 'DONE'][Math.floor(Math.random() * 3)],
    dueDate: new Date(Date.now() + (index + 1) * 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    metadata: {
      testType: 'volume',
      taskIndex: index,
      dataSize: 'medium'
    }
  });
  
  const response = http.post(`${baseUrl}/api/projects/${projectId}/tasks`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 201;
  volumeFailureRate.add(!success);
}

function createRisk(token, projectId, index) {
  const testData = generateTestData();
  const payload = JSON.stringify({
    title: `${testData.risk.title} - Volume ${index}`,
    description: `${testData.risk.description} - Extended description for volume testing with detailed risk analysis and mitigation strategies.`,
    category: testData.risk.category,
    severity: testData.risk.severity,
    likelihood: testData.risk.likelihood,
    relatedEntityType: 'project',
    relatedEntityId: projectId,
    metadata: {
      testType: 'volume',
      riskIndex: index
    }
  });
  
  const response = http.post(`${baseUrl}/api/risks`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 201;
  volumeFailureRate.add(!success);
}

function createModel(token, projectId, index) {
  const testData = generateTestData();
  const payload = JSON.stringify({
    name: `${testData.model.name} - Volume ${index}`,
    description: `${testData.model.description} - Comprehensive model description for volume testing`,
    type: testData.model.type,
    framework: testData.model.framework,
    version: `${testData.model.version}.${index}`,
    projectId: projectId,
    trainingData: `Large training dataset ${index} with comprehensive data points`,
    parameters: {
      layers: 10 + index,
      neurons: 1000 * (index + 1),
      epochs: 100,
      batchSize: 32,
      learningRate: 0.001,
      testType: 'volume'
    },
    metadata: {
      testType: 'volume',
      modelIndex: index,
      dataSize: 'large'
    }
  });
  
  const response = http.post(`${baseUrl}/api/models`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 201;
  volumeFailureRate.add(!success);
}

function createComprehensiveReport(token, type, format, index) {
  const payload = JSON.stringify({
    title: `Comprehensive ${type} Report ${index} - ${Date.now()}`,
    type: type,
    format: format,
    parameters: {
      dateRange: {
        start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString()
      },
      includeCharts: true,
      includeMetrics: true,
      includeDetails: true,
      includeAttachments: true,
      includeHistory: true,
      detailLevel: 'comprehensive',
      sections: [
        'executive_summary',
        'detailed_analysis',
        'metrics_breakdown',
        'risk_assessment',
        'compliance_status',
        'recommendations',
        'appendices'
      ]
    },
    metadata: {
      testType: 'volume',
      reportIndex: index,
      expectedSize: 'large'
    }
  });
  
  const response = http.post(`${baseUrl}/api/reports`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 201;
  volumeFailureRate.add(!success);
  
  if (success) {
    const body = JSON.parse(response.body);
    return body.id;
  }
  
  return null;
}

function updateProject(token, projectId, index) {
  const payload = JSON.stringify({
    description: `Updated project description ${index} - Volume testing with iteration ${index}`,
    status: 'ACTIVE',
    metadata: {
      lastUpdate: new Date().toISOString(),
      updateIndex: index,
      testType: 'volume'
    }
  });
  
  const response = http.put(`${baseUrl}/api/projects/${projectId}`, payload, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 200;
  volumeFailureRate.add(!success);
}

function downloadReport(token, reportId) {
  const response = http.get(`${baseUrl}/api/reports/${reportId}/download`, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 200 && response.body && response.body.length > 0;
  volumeFailureRate.add(!success);
  
  // Check for performance degradation
  const responseTime = response.timings.duration;
  const isSlowResponse = responseTime > 15000; // 15 seconds
  performanceDegradationRate.add(isSlowResponse);
}

function verifyProjectDataIntegrity(token, projectId) {
  // Verify that all created data is accessible and consistent
  const response = http.get(`${baseUrl}/api/projects/${projectId}`, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 200;
  
  if (success) {
    const project = JSON.parse(response.body);
    
    // Verify project has expected data
    const hasValidData = project.id === projectId && 
                        project.name && 
                        project.description;
    
    dataIntegrityRate.add(hasValidData);
  } else {
    dataIntegrityRate.add(0);
  }
  
  volumeFailureRate.add(!success);
}

function checkMetricsAfterOperations(token) {
  const response = http.get(`${baseUrl}/api/metrics/summary`, {
    headers: createAuthHeaders(token),
  });
  
  const success = response.status === 200;
  
  if (success) {
    const metrics = JSON.parse(response.body);
    
    // Verify metrics are being updated
    const hasValidMetrics = metrics.totalProjects !== undefined && 
                           metrics.totalProjects > 0;
    
    dataIntegrityRate.add(hasValidMetrics);
  } else {
    dataIntegrityRate.add(0);
  }
  
  volumeFailureRate.add(!success);
}

// Helper functions to generate large data sets
function generateLargeQuestionSet(framework) {
  const questions = [];
  
  for (let i = 0; i < 50; i++) {
    questions.push({
      id: `q_${framework}_${i}`,
      text: `Question ${i + 1} for ${framework}: This is a comprehensive question with detailed text content for volume testing purposes.`,
      type: 'text',
      required: Math.random() > 0.5,
      category: `category_${Math.floor(i / 10)}`
    });
  }
  
  return questions;
}

function generateDetailedAnswers() {
  const answers = [];
  
  for (let i = 0; i < 50; i++) {
    answers.push({
      questionId: `q_${i}`,
      answer: `Detailed answer ${i + 1} with comprehensive explanation and supporting documentation for volume testing purposes. This answer contains substantial text content to test data handling.`,
      confidence: Math.random(),
      notes: `Additional notes for answer ${i + 1}`
    });
  }
  
  return answers;
}