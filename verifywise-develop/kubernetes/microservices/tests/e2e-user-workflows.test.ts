/**
 * End-to-End User Workflow Tests
 * 
 * These tests validate complete user workflows across multiple microservices:
 * - Complete user registration and login flow
 * - Project creation with risk assessment
 * - Assessment completion workflow
 * - Policy assignment and acknowledgment
 * - Model registration and evaluation
 * - Notification delivery
 * - Report generation
 * 
 * Requirements: 10.3
 * 
 * Prerequisites:
 * - All microservices must be deployed and accessible
 * - API Gateway must be configured and running
 * - Event bus must be operational for inter-service communication
 * - Set GATEWAY_URL environment variable (e.g., http://localhost:8080)
 * - Set TEST_USER_EMAIL and TEST_USER_PASSWORD for test user
 */

import axios, { AxiosResponse } from 'axios';

// Configuration
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://localhost:8080';
const TEST_USER_EMAIL = process.env.TEST_USER_EMAIL || 'e2e-test@verifywise.com';
const TEST_USER_PASSWORD = process.env.TEST_USER_PASSWORD || 'E2ETestPassword123!';
const TEST_TIMEOUT = 60000; // 60 seconds for E2E tests
const WORKFLOW_DELAY = 2000; // 2 seconds between workflow steps

// Test data
const TEST_PROJECT_NAME = `E2E Test Project ${Date.now()}`;
const TEST_MODEL_NAME = `E2E Test Model ${Date.now()}`;
const TEST_POLICY_NAME = `E2E Test Policy ${Date.now()}`;

// Helper to make authenticated requests
async function makeAuthenticatedRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  token: string,
  data?: any
): Promise<AxiosResponse> {
  try {
    const response = await axios({
      method,
      url: `${GATEWAY_URL}${path}`,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data,
      timeout: 30000,
      validateStatus: (status) => status < 500
    });
    return response;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      return error.response;
    }
    throw error;
  }
}

// Helper to make unauthenticated requests
async function makeRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  data?: any
): Promise<AxiosResponse> {
  try {
    const response = await axios({
      method,
      url: `${GATEWAY_URL}${path}`,
      headers: {
        'Content-Type': 'application/json'
      },
      data,
      timeout: 30000,
      validateStatus: (status) => status < 500
    });
    return response;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      return error.response;
    }
    throw error;
  }
}

// Helper to wait between workflow steps
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper to poll for async operations
async function pollForCondition(
  checkFn: () => Promise<boolean>,
  maxAttempts: number = 10,
  delayMs: number = 2000
): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    if (await checkFn()) {
      return true;
    }
    await sleep(delayMs);
  }
  return false;
}

describe('End-to-End User Workflow Tests', () => {
  let authToken: string;
  let userId: string;
  let projectId: string;
  let assessmentId: string;
  let modelId: string;
  let policyId: string;
  let reportId: string;

  describe('1. Complete User Registration and Login Flow', () => {
    
    it('should register a new user successfully', async () => {
      const registrationData = {
        email: TEST_USER_EMAIL,
        password: TEST_USER_PASSWORD,
        firstName: 'E2E',
        lastName: 'Test User',
        organizationName: 'E2E Test Organization'
      };

      const response = await makeRequest('POST', '/api/auth/register', registrationData);
      
      // Should succeed or user already exists
      expect([200, 201, 409]).toContain(response.status);
      
      if (response.status === 201) {
        expect(response.data).toHaveProperty('user');
        expect(response.data.user).toHaveProperty('id');
        expect(response.data.user.email).toBe(TEST_USER_EMAIL);
        userId = response.data.user.id;
      }
    }, TEST_TIMEOUT);

    it('should login with registered user credentials', async () => {
      const loginData = {
        email: TEST_USER_EMAIL,
        password: TEST_USER_PASSWORD
      };

      const response = await makeRequest('POST', '/api/auth/login', loginData);
      
      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('token');
      expect(response.data).toHaveProperty('user');
      expect(response.data.user.email).toBe(TEST_USER_EMAIL);
      
      authToken = response.data.token;
      userId = response.data.user.id;
    }, TEST_TIMEOUT);

    it('should access protected endpoint with valid token', async () => {
      const response = await makeAuthenticatedRequest('GET', '/api/auth/profile', authToken);
      
      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('id');
      expect(response.data.email).toBe(TEST_USER_EMAIL);
    }, TEST_TIMEOUT);

    it('should reject access with invalid token', async () => {
      const response = await makeAuthenticatedRequest('GET', '/api/auth/profile', 'invalid-token');
      
      expect(response.status).toBe(401);
    }, TEST_TIMEOUT);
  });

  describe('2. Project Creation with Risk Assessment', () => {
    
    it('should create a new AI project', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const projectData = {
        name: TEST_PROJECT_NAME,
        description: 'E2E test project for workflow validation',
        type: 'AI_SYSTEM',
        riskLevel: 'HIGH',
        complianceFrameworks: ['EU_AI_ACT', 'ISO_42001'],
        teamMembers: [userId]
      };

      const response = await makeAuthenticatedRequest('POST', '/api/projects', authToken, projectData);
      
      expect([200, 201]).toContain(response.status);
      expect(response.data).toHaveProperty('id');
      expect(response.data.name).toBe(TEST_PROJECT_NAME);
      expect(response.data.type).toBe('AI_SYSTEM');
      
      projectId = response.data.id;
    }, TEST_TIMEOUT);

    it('should automatically trigger risk assessment for new project', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Poll for risk assessment creation (async process)
      const riskAssessmentCreated = await pollForCondition(async () => {
        const response = await makeAuthenticatedRequest('GET', `/api/risks?projectId=${projectId}`, authToken);
        return response.status === 200 && response.data.length > 0;
      });
      
      expect(riskAssessmentCreated).toBe(true);
      
      // Verify risk assessment details
      const response = await makeAuthenticatedRequest('GET', `/api/risks?projectId=${projectId}`, authToken);
      expect(response.status).toBe(200);
      expect(response.data.length).toBeGreaterThan(0);
      expect(response.data[0]).toHaveProperty('projectId', projectId);
      expect(response.data[0]).toHaveProperty('riskLevel');
    }, TEST_TIMEOUT);

    it('should create project milestones and tasks', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Create milestone
      const milestoneData = {
        projectId,
        name: 'Risk Assessment Completion',
        description: 'Complete initial risk assessment',
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
        status: 'PENDING'
      };

      const milestoneResponse = await makeAuthenticatedRequest('POST', '/api/projects/milestones', authToken, milestoneData);
      expect([200, 201]).toContain(milestoneResponse.status);
      
      const milestoneId = milestoneResponse.data.id;
      
      // Create task
      const taskData = {
        projectId,
        milestoneId,
        title: 'Conduct AI Risk Assessment',
        description: 'Perform comprehensive risk assessment for AI system',
        assigneeId: userId,
        priority: 'HIGH',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
        status: 'TODO'
      };

      const taskResponse = await makeAuthenticatedRequest('POST', '/api/tasks', authToken, taskData);
      expect([200, 201]).toContain(taskResponse.status);
      expect(taskResponse.data).toHaveProperty('id');
      expect(taskResponse.data.title).toBe('Conduct AI Risk Assessment');
    }, TEST_TIMEOUT);
  });

  describe('3. Assessment Completion Workflow', () => {
    
    it('should create a compliance assessment', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const assessmentData = {
        projectId,
        frameworkType: 'EU_AI_ACT',
        title: 'EU AI Act Compliance Assessment',
        description: 'Comprehensive assessment for EU AI Act compliance',
        status: 'IN_PROGRESS'
      };

      const response = await makeAuthenticatedRequest('POST', '/api/assessments', authToken, assessmentData);
      
      expect([200, 201]).toContain(response.status);
      expect(response.data).toHaveProperty('id');
      expect(response.data.frameworkType).toBe('EU_AI_ACT');
      expect(response.data.projectId).toBe(projectId);
      
      assessmentId = response.data.id;
    }, TEST_TIMEOUT);

    it('should answer assessment questions', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Get assessment questions
      const questionsResponse = await makeAuthenticatedRequest('GET', `/api/assessments/${assessmentId}/questions`, authToken);
      expect(questionsResponse.status).toBe(200);
      
      if (questionsResponse.data.length > 0) {
        // Answer first few questions
        const answers = questionsResponse.data.slice(0, 3).map((question: any) => ({
          questionId: question.id,
          answer: 'YES',
          evidence: 'E2E test evidence for compliance',
          notes: 'Automated test response'
        }));

        const answersResponse = await makeAuthenticatedRequest('POST', `/api/assessments/${assessmentId}/answers`, authToken, { answers });
        expect([200, 201]).toContain(answersResponse.status);
      }
    }, TEST_TIMEOUT);

    it('should complete assessment and trigger compliance record creation', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Mark assessment as completed
      const completionData = {
        status: 'COMPLETED',
        completedAt: new Date().toISOString(),
        overallScore: 85,
        complianceLevel: 'COMPLIANT'
      };

      const response = await makeAuthenticatedRequest('PUT', `/api/assessments/${assessmentId}`, authToken, completionData);
      expect(response.status).toBe(200);
      
      // Poll for compliance record creation (async process)
      const complianceRecordCreated = await pollForCondition(async () => {
        const response = await makeAuthenticatedRequest('GET', `/api/projects/${projectId}/compliance-records`, authToken);
        return response.status === 200 && response.data.length > 0;
      });
      
      expect(complianceRecordCreated).toBe(true);
    }, TEST_TIMEOUT);
  });

  describe('4. Policy Assignment and Acknowledgment', () => {
    
    it('should create a policy template', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const policyTemplateData = {
        name: 'AI Ethics Policy Template',
        description: 'Template for AI ethics and responsible AI policies',
        category: 'AI_ETHICS',
        framework: 'EU_AI_ACT',
        content: 'This policy template defines ethical guidelines for AI development and deployment.',
        variables: ['organization_name', 'effective_date']
      };

      const response = await makeAuthenticatedRequest('POST', '/api/policy-templates', authToken, policyTemplateData);
      expect([200, 201]).toContain(response.status);
    }, TEST_TIMEOUT);

    it('should create a policy from template', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const policyData = {
        name: TEST_POLICY_NAME,
        description: 'E2E test policy for workflow validation',
        category: 'AI_ETHICS',
        framework: 'EU_AI_ACT',
        content: 'This is a test policy for E2E workflow validation.',
        version: '1.0',
        status: 'DRAFT',
        effectiveDate: new Date().toISOString(),
        expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() // 1 year from now
      };

      const response = await makeAuthenticatedRequest('POST', '/api/policies', authToken, policyData);
      
      expect([200, 201]).toContain(response.status);
      expect(response.data).toHaveProperty('id');
      expect(response.data.name).toBe(TEST_POLICY_NAME);
      
      policyId = response.data.id;
    }, TEST_TIMEOUT);

    it('should publish policy and trigger distribution', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Approve and publish policy
      const publishData = {
        status: 'PUBLISHED',
        publishedAt: new Date().toISOString(),
        publishedBy: userId
      };

      const response = await makeAuthenticatedRequest('PUT', `/api/policies/${policyId}/publish`, authToken, publishData);
      expect(response.status).toBe(200);
      
      // Poll for policy distribution (async process)
      const policyDistributed = await pollForCondition(async () => {
        const response = await makeAuthenticatedRequest('GET', `/api/policies/${policyId}/distribution`, authToken);
        return response.status === 200 && response.data.length > 0;
      });
      
      expect(policyDistributed).toBe(true);
    }, TEST_TIMEOUT);

    it('should acknowledge policy', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const acknowledgmentData = {
        policyId,
        userId,
        acknowledgedAt: new Date().toISOString(),
        comments: 'E2E test acknowledgment'
      };

      const response = await makeAuthenticatedRequest('POST', `/api/policies/${policyId}/acknowledge`, authToken, acknowledgmentData);
      expect([200, 201]).toContain(response.status);
      
      // Verify acknowledgment was recorded
      const verifyResponse = await makeAuthenticatedRequest('GET', `/api/policies/${policyId}/acknowledgments`, authToken);
      expect(verifyResponse.status).toBe(200);
      expect(verifyResponse.data.some((ack: any) => ack.userId === userId)).toBe(true);
    }, TEST_TIMEOUT);
  });

  describe('5. Model Registration and Evaluation', () => {
    
    it('should register a new AI model', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const modelData = {
        name: TEST_MODEL_NAME,
        description: 'E2E test model for workflow validation',
        type: 'CLASSIFICATION',
        framework: 'TENSORFLOW',
        version: '1.0.0',
        projectId,
        metadata: {
          inputShape: [224, 224, 3],
          outputClasses: 10,
          accuracy: 0.95
        },
        tags: ['e2e-test', 'classification']
      };

      const response = await makeAuthenticatedRequest('POST', '/api/models', authToken, modelData);
      
      expect([200, 201]).toContain(response.status);
      expect(response.data).toHaveProperty('id');
      expect(response.data.name).toBe(TEST_MODEL_NAME);
      expect(response.data.projectId).toBe(projectId);
      
      modelId = response.data.id;
    }, TEST_TIMEOUT);

    it('should trigger automatic evaluation for registered model', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Poll for evaluation creation (async process)
      const evaluationCreated = await pollForCondition(async () => {
        const response = await makeAuthenticatedRequest('GET', `/api/evaluations?modelId=${modelId}`, authToken);
        return response.status === 200 && response.data.length > 0;
      });
      
      expect(evaluationCreated).toBe(true);
      
      // Verify evaluation details
      const response = await makeAuthenticatedRequest('GET', `/api/evaluations?modelId=${modelId}`, authToken);
      expect(response.status).toBe(200);
      expect(response.data.length).toBeGreaterThan(0);
      expect(response.data[0]).toHaveProperty('modelId', modelId);
      expect(response.data[0]).toHaveProperty('status');
    }, TEST_TIMEOUT);

    it('should record model metrics', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const metricsData = {
        modelId,
        metricType: 'ACCURACY',
        value: 0.95,
        timestamp: new Date().toISOString(),
        metadata: {
          testSet: 'validation',
          sampleSize: 1000
        }
      };

      const response = await makeAuthenticatedRequest('POST', '/api/models/metrics', authToken, metricsData);
      expect([200, 201]).toContain(response.status);
      
      // Verify metrics were recorded
      const verifyResponse = await makeAuthenticatedRequest('GET', `/api/models/${modelId}/metrics`, authToken);
      expect(verifyResponse.status).toBe(200);
      expect(verifyResponse.data.length).toBeGreaterThan(0);
    }, TEST_TIMEOUT);
  });

  describe('6. Notification Delivery', () => {
    
    it('should trigger notifications for project events', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Poll for notifications (async process)
      const notificationsCreated = await pollForCondition(async () => {
        const response = await makeAuthenticatedRequest('GET', `/api/notifications?userId=${userId}`, authToken);
        return response.status === 200 && response.data.length > 0;
      });
      
      expect(notificationsCreated).toBe(true);
      
      // Verify notification content
      const response = await makeAuthenticatedRequest('GET', `/api/notifications?userId=${userId}`, authToken);
      expect(response.status).toBe(200);
      expect(response.data.length).toBeGreaterThan(0);
      
      // Should have notifications for project creation, assessment completion, etc.
      const notificationTypes = response.data.map((n: any) => n.type);
      expect(notificationTypes).toContain('PROJECT_CREATED');
    }, TEST_TIMEOUT);

    it('should create and trigger webhook', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const webhookData = {
        name: 'E2E Test Webhook',
        url: 'https://httpbin.org/post',
        events: ['PROJECT_CREATED', 'ASSESSMENT_COMPLETED'],
        active: true,
        secret: 'e2e-test-secret'
      };

      const response = await makeAuthenticatedRequest('POST', '/api/webhooks', authToken, webhookData);
      expect([200, 201]).toContain(response.status);
      
      const webhookId = response.data.id;
      
      // Verify webhook was created
      const verifyResponse = await makeAuthenticatedRequest('GET', `/api/webhooks/${webhookId}`, authToken);
      expect(verifyResponse.status).toBe(200);
      expect(verifyResponse.data.name).toBe('E2E Test Webhook');
    }, TEST_TIMEOUT);
  });

  describe('7. Report Generation', () => {
    
    it('should generate executive dashboard data', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const response = await makeAuthenticatedRequest('GET', '/api/dashboard/executive', authToken);
      
      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('summary');
      expect(response.data).toHaveProperty('metrics');
      expect(response.data).toHaveProperty('projects');
      expect(response.data).toHaveProperty('risks');
      
      // Should include our test project
      expect(response.data.projects.some((p: any) => p.id === projectId)).toBe(true);
    }, TEST_TIMEOUT);

    it('should generate operational dashboard data', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const response = await makeAuthenticatedRequest('GET', '/api/dashboard/operational', authToken);
      
      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('tasks');
      expect(response.data).toHaveProperty('assessments');
      expect(response.data).toHaveProperty('models');
      expect(response.data).toHaveProperty('policies');
    }, TEST_TIMEOUT);

    it('should generate PDF compliance report', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const reportData = {
        type: 'COMPLIANCE_REPORT',
        projectId,
        format: 'PDF',
        title: 'E2E Test Compliance Report',
        sections: ['PROJECT_OVERVIEW', 'RISK_ASSESSMENT', 'COMPLIANCE_STATUS'],
        includeCharts: true
      };

      const response = await makeAuthenticatedRequest('POST', '/api/reports/generate', authToken, reportData);
      
      expect([200, 201, 202]).toContain(response.status);
      expect(response.data).toHaveProperty('reportId');
      
      reportId = response.data.reportId;
      
      // Poll for report completion (async process)
      const reportCompleted = await pollForCondition(async () => {
        const response = await makeAuthenticatedRequest('GET', `/api/reports/${reportId}`, authToken);
        return response.status === 200 && response.data.status === 'COMPLETED';
      }, 15, 3000); // 15 attempts, 3 seconds each
      
      expect(reportCompleted).toBe(true);
    }, TEST_TIMEOUT);

    it('should download generated report', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const response = await makeAuthenticatedRequest('GET', `/api/reports/${reportId}/download`, authToken);
      
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('application/pdf');
      expect(response.data).toBeDefined();
    }, TEST_TIMEOUT);

    it('should generate activity log report', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const response = await makeAuthenticatedRequest('GET', `/api/activity-logs?projectId=${projectId}`, authToken);
      
      expect(response.status).toBe(200);
      expect(response.data.length).toBeGreaterThan(0);
      
      // Should have activity logs for all our workflow steps
      const activityTypes = response.data.map((log: any) => log.action);
      expect(activityTypes).toContain('PROJECT_CREATED');
      expect(activityTypes).toContain('ASSESSMENT_CREATED');
      expect(activityTypes).toContain('MODEL_REGISTERED');
    }, TEST_TIMEOUT);
  });

  describe('8. Workflow Integration Verification', () => {
    
    it('should verify all services communicated via events', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Check that events were published and consumed across services
      const metricsResponse = await makeAuthenticatedRequest('GET', '/api/metrics/events', authToken);
      
      expect(metricsResponse.status).toBe(200);
      expect(metricsResponse.data).toHaveProperty('totalEvents');
      expect(metricsResponse.data.totalEvents).toBeGreaterThan(0);
      
      // Should have events from multiple services
      const eventTypes = metricsResponse.data.eventTypes || [];
      expect(eventTypes.some((type: string) => type.includes('project'))).toBe(true);
      expect(eventTypes.some((type: string) => type.includes('assessment'))).toBe(true);
      expect(eventTypes.some((type: string) => type.includes('model'))).toBe(true);
    }, TEST_TIMEOUT);

    it('should verify data consistency across services', async () => {
      await sleep(WORKFLOW_DELAY);
      
      // Verify project exists in all relevant services
      const projectResponse = await makeAuthenticatedRequest('GET', `/api/projects/${projectId}`, authToken);
      expect(projectResponse.status).toBe(200);
      
      const riskResponse = await makeAuthenticatedRequest('GET', `/api/risks?projectId=${projectId}`, authToken);
      expect(riskResponse.status).toBe(200);
      expect(riskResponse.data.length).toBeGreaterThan(0);
      
      const modelResponse = await makeAuthenticatedRequest('GET', `/api/models?projectId=${projectId}`, authToken);
      expect(modelResponse.status).toBe(200);
      expect(modelResponse.data.length).toBeGreaterThan(0);
      
      // All should reference the same project ID
      expect(riskResponse.data[0].projectId).toBe(projectId);
      expect(modelResponse.data[0].projectId).toBe(projectId);
    }, TEST_TIMEOUT);

    it('should verify complete audit trail exists', async () => {
      await sleep(WORKFLOW_DELAY);
      
      const auditResponse = await makeAuthenticatedRequest('GET', `/api/activity-logs?userId=${userId}`, authToken);
      
      expect(auditResponse.status).toBe(200);
      expect(auditResponse.data.length).toBeGreaterThan(5); // Should have multiple activities
      
      // Verify chronological order and completeness
      const activities = auditResponse.data.sort((a: any, b: any) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
      
      const actionTypes = activities.map((a: any) => a.action);
      expect(actionTypes).toContain('USER_LOGIN');
      expect(actionTypes).toContain('PROJECT_CREATED');
      expect(actionTypes).toContain('ASSESSMENT_CREATED');
      expect(actionTypes).toContain('MODEL_REGISTERED');
      expect(actionTypes).toContain('POLICY_ACKNOWLEDGED');
    }, TEST_TIMEOUT);
  });

  // Cleanup after all tests
  afterAll(async () => {
    if (authToken && projectId) {
      try {
        // Clean up test data
        await makeAuthenticatedRequest('DELETE', `/api/projects/${projectId}`, authToken);
        if (modelId) {
          await makeAuthenticatedRequest('DELETE', `/api/models/${modelId}`, authToken);
        }
        if (policyId) {
          await makeAuthenticatedRequest('DELETE', `/api/policies/${policyId}`, authToken);
        }
      } catch (error) {
        console.warn('Cleanup failed:', error);
      }
    }
  });
});