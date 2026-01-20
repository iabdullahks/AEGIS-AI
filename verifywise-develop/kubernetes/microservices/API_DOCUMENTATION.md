# VerifyWise Microservices API Documentation

## Table of Contents
- [API Overview](#api-overview)
- [Authentication](#authentication)
- [Auth Service API](#auth-service-api)
- [Project Service API](#project-service-api)
- [Risk Service API](#risk-service-api)
- [Model Service API](#model-service-api)
- [Policy Service API](#policy-service-api)
- [Evaluation Service API](#evaluation-service-api)
- [Notification Service API](#notification-service-api)
- [Reporting Service API](#reporting-service-api)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)

## API Overview

All APIs are accessed through the API Gateway at the following base URLs:
- **Development**: `http://localhost:8080`
- **Staging**: `https://staging-api.verifywise.com`
- **Production**: `https://api.verifywise.com`

### Common Headers
```
Authorization: Bearer <jwt_token>
Content-Type: application/json
Accept: application/json
X-Correlation-ID: <uuid> (optional, for tracing)
```

### Response Format
All APIs return responses in the following format:
```json
{
  "success": true,
  "data": { ... },
  "message": "Success message",
  "timestamp": "2024-01-19T10:30:00Z",
  "correlationId": "uuid"
}
```

Error responses:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description",
    "details": { ... }
  },
  "timestamp": "2024-01-19T10:30:00Z",
  "correlationId": "uuid"
}
```

## Authentication

### JWT Token Structure
```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "roles": ["admin", "user"],
  "permissions": ["read:projects", "write:projects"],
  "iat": 1642608600,
  "exp": 1642612200
}
```

### Authentication Flow
1. Login via `/api/auth/login`
2. Receive JWT access token and refresh token
3. Include access token in `Authorization: Bearer <token>` header
4. Refresh token when expired via `/api/auth/refresh`

## Auth Service API

**Base Path**: `/api/auth`, `/api/users`

### Authentication Endpoints

#### POST /api/auth/register
Register a new user.

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "roles": ["user"]
    },
    "tokens": {
      "accessToken": "jwt_token",
      "refreshToken": "refresh_token",
      "expiresIn": 3600
    }
  }
}
```

#### POST /api/auth/login
Authenticate user and return tokens.

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

#### POST /api/auth/refresh
Refresh access token using refresh token.

**Request Body**:
```json
{
  "refreshToken": "refresh_token"
}
```

#### POST /api/auth/logout
Logout user and invalidate tokens.

#### POST /api/auth/forgot-password
Request password reset.

**Request Body**:
```json
{
  "email": "user@example.com"
}
```

#### POST /api/auth/reset-password
Reset password with token.

**Request Body**:
```json
{
  "token": "reset_token",
  "newPassword": "newSecurePassword123"
}
```

### OAuth2 Endpoints

#### POST /api/auth/oauth/google
Authenticate with Google OAuth2.

#### POST /api/auth/oauth/microsoft
Authenticate with Microsoft OAuth2.

### User Management Endpoints

#### GET /api/users
Get all users (admin only).

**Query Parameters**:
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10)
- `search`: Search term
- `role`: Filter by role

#### GET /api/users/:id
Get user by ID.

#### PUT /api/users/:id
Update user information.

**Request Body**:
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "newemail@example.com"
}
```

#### DELETE /api/users/:id
Delete user (admin only).

#### GET /api/users/:id/roles
Get user roles.

#### PUT /api/users/:id/roles
Update user roles (admin only).

**Request Body**:
```json
{
  "roles": ["admin", "user"]
}
```

## Project Service API

**Base Path**: `/api/projects`, `/api/assessments`, `/api/tasks`

### Project Endpoints

#### GET /api/projects
Get all projects for the authenticated user.

**Query Parameters**:
- `page`: Page number
- `limit`: Items per page
- `status`: Filter by status
- `framework`: Filter by compliance framework

**Response**:
```json
{
  "success": true,
  "data": {
    "projects": [
      {
        "id": "uuid",
        "name": "AI Chatbot Project",
        "description": "Customer service chatbot",
        "status": "active",
        "ownerId": "user_uuid",
        "teamMembers": ["user1_uuid", "user2_uuid"],
        "complianceFrameworks": ["EU_AI_ACT", "ISO_42001"],
        "createdAt": "2024-01-01T00:00:00Z",
        "updatedAt": "2024-01-19T10:30:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "pages": 3
    }
  }
}
```

#### POST /api/projects
Create a new project.

**Request Body**:
```json
{
  "name": "AI Chatbot Project",
  "description": "Customer service chatbot",
  "complianceFrameworks": ["EU_AI_ACT", "ISO_42001"],
  "teamMembers": ["user1_uuid", "user2_uuid"],
  "startDate": "2024-01-01",
  "endDate": "2024-12-31"
}
```

#### GET /api/projects/:id
Get project by ID.

#### PUT /api/projects/:id
Update project.

#### DELETE /api/projects/:id
Delete project.

### Assessment Endpoints

#### GET /api/projects/:projectId/assessments
Get assessments for a project.

#### POST /api/projects/:projectId/assessments
Create new assessment.

**Request Body**:
```json
{
  "framework": "EU_AI_ACT",
  "title": "EU AI Act Compliance Assessment",
  "description": "Initial compliance assessment"
}
```

#### GET /api/assessments/:id
Get assessment by ID.

#### PUT /api/assessments/:id
Update assessment.

#### DELETE /api/assessments/:id
Delete assessment.

### Task Endpoints

#### GET /api/projects/:projectId/tasks
Get tasks for a project.

#### POST /api/projects/:projectId/tasks
Create new task.

**Request Body**:
```json
{
  "title": "Complete risk assessment",
  "description": "Identify and assess project risks",
  "assigneeId": "user_uuid",
  "priority": "high",
  "dueDate": "2024-02-01"
}
```

#### GET /api/tasks/:id
Get task by ID.

#### PUT /api/tasks/:id
Update task.

#### DELETE /api/tasks/:id
Delete task.

## Risk Service API

**Base Path**: `/api/risks`, `/api/vendors`

### Risk Endpoints

#### GET /api/risks
Get all risks.

**Query Parameters**:
- `page`: Page number
- `limit`: Items per page
- `category`: Filter by risk category
- `severity`: Filter by severity
- `status`: Filter by status
- `entityType`: Filter by related entity type
- `entityId`: Filter by related entity ID

#### POST /api/risks
Create new risk.

**Request Body**:
```json
{
  "title": "Data Privacy Risk",
  "description": "Risk of personal data exposure",
  "category": "privacy",
  "severity": "high",
  "likelihood": "medium",
  "relatedEntityType": "project",
  "relatedEntityId": "project_uuid",
  "mitigationStrategy": "Implement data encryption"
}
```

#### GET /api/risks/:id
Get risk by ID.

#### PUT /api/risks/:id
Update risk.

#### DELETE /api/risks/:id
Delete risk.

#### GET /api/risks/:id/mitigations
Get risk mitigations.

#### POST /api/risks/:id/mitigations
Create risk mitigation.

### Vendor Endpoints

#### GET /api/vendors
Get all vendors.

#### POST /api/vendors
Create new vendor.

**Request Body**:
```json
{
  "name": "AI Model Provider Inc.",
  "description": "Third-party AI model provider",
  "contactInfo": {
    "email": "contact@aimodelprovider.com",
    "phone": "+1-555-0123",
    "address": "123 AI Street, Tech City, TC 12345"
  },
  "riskLevel": "medium",
  "complianceStatus": "compliant"
}
```

#### GET /api/vendors/:id
Get vendor by ID.

#### PUT /api/vendors/:id
Update vendor.

#### DELETE /api/vendors/:id
Delete vendor.

#### GET /api/vendors/:id/risks
Get vendor risks.

#### POST /api/vendors/:id/risks
Create vendor risk.

## Model Service API

**Base Path**: `/api/models`

### Model Endpoints

#### GET /api/models
Get all models.

**Query Parameters**:
- `page`: Page number
- `limit`: Items per page
- `type`: Filter by model type
- `status`: Filter by status
- `projectId`: Filter by project

#### POST /api/models
Register new model.

**Request Body**:
```json
{
  "name": "Customer Service Chatbot v1.0",
  "description": "GPT-based customer service model",
  "type": "language_model",
  "framework": "transformers",
  "version": "1.0.0",
  "projectId": "project_uuid",
  "trainingData": "Customer service conversations dataset",
  "parameters": {
    "model_size": "7B",
    "context_length": 4096,
    "temperature": 0.7
  }
}
```

#### GET /api/models/:id
Get model by ID.

#### PUT /api/models/:id
Update model.

#### DELETE /api/models/:id
Delete model.

#### GET /api/models/:id/versions
Get model versions.

#### POST /api/models/:id/versions
Create new model version.

#### GET /api/models/:id/metrics
Get model metrics.

#### POST /api/models/:id/metrics
Record model metrics.

#### GET /api/models/:id/deployments
Get model deployments.

#### POST /api/models/:id/deployments
Create model deployment.

## Policy Service API

**Base Path**: `/api/policies`, `/api/policy-templates`, `/api/compliance-frameworks`

### Policy Endpoints

#### GET /api/policies
Get all policies.

**Query Parameters**:
- `page`: Page number
- `limit`: Items per page
- `status`: Filter by status
- `category`: Filter by category
- `framework`: Filter by compliance framework

#### POST /api/policies
Create new policy.

**Request Body**:
```json
{
  "title": "AI Model Usage Policy",
  "description": "Guidelines for AI model usage",
  "content": "Policy content in markdown format...",
  "category": "ai_governance",
  "framework": "EU_AI_ACT",
  "effectiveDate": "2024-02-01",
  "expiryDate": "2025-02-01"
}
```

#### GET /api/policies/:id
Get policy by ID.

#### PUT /api/policies/:id
Update policy.

#### DELETE /api/policies/:id
Delete policy.

#### GET /api/policies/:id/versions
Get policy versions.

#### POST /api/policies/:id/versions
Create new policy version.

#### POST /api/policies/:id/approve
Approve policy.

#### POST /api/policies/:id/publish
Publish policy.

#### POST /api/policies/:id/acknowledge
Acknowledge policy (user action).

### Policy Template Endpoints

#### GET /api/policy-templates
Get all policy templates.

#### GET /api/policy-templates/:id
Get policy template by ID.

### Compliance Framework Endpoints

#### GET /api/compliance-frameworks
Get all compliance frameworks.

#### GET /api/compliance-frameworks/:id
Get compliance framework by ID.

#### GET /api/policies/:id/mappings
Get policy compliance mappings.

#### POST /api/policies/:id/mappings
Create policy compliance mapping.

## Evaluation Service API

**Base Path**: `/api/evaluations`, `/api/test-suites`, `/api/benchmarks`

### Evaluation Endpoints

#### POST /api/evaluations
Start new evaluation.

**Request Body**:
```json
{
  "modelId": "model_uuid",
  "testSuiteId": "test_suite_uuid",
  "configuration": {
    "iterations": 100,
    "timeout": 300,
    "parallel": true
  }
}
```

#### GET /api/evaluations/:id
Get evaluation by ID.

#### GET /api/evaluations/:id/results
Get evaluation results.

#### POST /api/evaluations/:id/run
Run evaluation.

### Test Suite Endpoints

#### GET /api/test-suites
Get all test suites.

#### POST /api/test-suites
Create new test suite.

#### GET /api/test-suites/:id
Get test suite by ID.

#### POST /api/test-suites/:id/run
Run test suite.

### Benchmark Endpoints

#### GET /api/benchmarks
Get all benchmarks.

#### GET /api/benchmarks/:id
Get benchmark by ID.

## Notification Service API

**Base Path**: `/api/notifications`, `/api/integrations`, `/api/webhooks`, `/api/automation-rules`

### Notification Endpoints

#### POST /api/notifications
Send notification.

**Request Body**:
```json
{
  "recipientId": "user_uuid",
  "type": "email",
  "channel": "email",
  "subject": "Project Update",
  "content": "Your project has been updated.",
  "priority": "normal"
}
```

#### GET /api/notifications
Get notifications for user.

#### GET /api/notifications/:id
Get notification by ID.

#### PUT /api/notifications/:id/read
Mark notification as read.

### Integration Endpoints

#### GET /api/integrations
Get all integrations.

#### POST /api/integrations
Create new integration.

**Request Body**:
```json
{
  "type": "slack",
  "name": "Team Slack",
  "config": {
    "webhook_url": "https://hooks.slack.com/...",
    "channel": "#general"
  }
}
```

#### GET /api/integrations/:id
Get integration by ID.

#### PUT /api/integrations/:id
Update integration.

#### DELETE /api/integrations/:id
Delete integration.

### Webhook Endpoints

#### GET /api/webhooks
Get all webhooks.

#### POST /api/webhooks
Create new webhook.

#### GET /api/webhooks/:id
Get webhook by ID.

#### PUT /api/webhooks/:id
Update webhook.

#### DELETE /api/webhooks/:id
Delete webhook.

### Automation Rule Endpoints

#### GET /api/automation-rules
Get all automation rules.

#### POST /api/automation-rules
Create new automation rule.

**Request Body**:
```json
{
  "name": "Project Created Notification",
  "trigger": {
    "event": "project.created"
  },
  "conditions": [
    {
      "field": "project.status",
      "operator": "equals",
      "value": "active"
    }
  ],
  "actions": [
    {
      "type": "send_email",
      "config": {
        "template": "project_created",
        "recipients": ["team@company.com"]
      }
    }
  ],
  "enabled": true
}
```

#### GET /api/automation-rules/:id
Get automation rule by ID.

#### PUT /api/automation-rules/:id
Update automation rule.

#### DELETE /api/automation-rules/:id
Delete automation rule.

## Reporting Service API

**Base Path**: `/api/dashboard`, `/api/reports`, `/api/activity-logs`, `/api/metrics`

### Dashboard Endpoints

#### GET /api/dashboard/executive
Get executive dashboard data.

**Response**:
```json
{
  "success": true,
  "data": {
    "totalProjects": 45,
    "activeRisks": 12,
    "complianceScore": 87.5,
    "recentIncidents": 2,
    "trendData": [
      {
        "date": "2024-01-01",
        "projects": 40,
        "risks": 15,
        "compliance": 85.0
      }
    ]
  }
}
```

#### GET /api/dashboard/operational
Get operational dashboard data.

#### GET /api/dashboard/custom/:id
Get custom dashboard data.

### Report Endpoints

#### GET /api/reports
Get all reports.

#### POST /api/reports
Generate new report.

**Request Body**:
```json
{
  "title": "Monthly Compliance Report",
  "type": "compliance",
  "format": "pdf",
  "parameters": {
    "startDate": "2024-01-01",
    "endDate": "2024-01-31",
    "includeCharts": true,
    "includeDetails": true
  }
}
```

#### GET /api/reports/:id
Get report by ID.

#### GET /api/reports/:id/download
Download report file.

### Activity Log Endpoints

#### GET /api/activity-logs
Get activity logs.

**Query Parameters**:
- `entityType`: Filter by entity type
- `entityId`: Filter by entity ID
- `userId`: Filter by user
- `action`: Filter by action
- `startDate`: Filter by start date
- `endDate`: Filter by end date

#### GET /api/activity-logs/:entityType/:entityId
Get activity logs for specific entity.

### Metrics Endpoints

#### GET /api/metrics/summary
Get metrics summary.

#### GET /api/metrics/:type
Get metrics by type.

**Types**: `projects`, `risks`, `models`, `policies`, `evaluations`, `users`

## Error Handling

### HTTP Status Codes
- `200`: Success
- `201`: Created
- `400`: Bad Request
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Not Found
- `409`: Conflict
- `422`: Unprocessable Entity
- `429`: Too Many Requests
- `500`: Internal Server Error
- `503`: Service Unavailable

### Error Response Format
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": {
      "field": "email",
      "reason": "Invalid email format"
    }
  },
  "timestamp": "2024-01-19T10:30:00Z",
  "correlationId": "uuid"
}
```

### Common Error Codes
- `AUTHENTICATION_REQUIRED`: Missing or invalid authentication
- `AUTHORIZATION_FAILED`: Insufficient permissions
- `VALIDATION_ERROR`: Invalid input data
- `RESOURCE_NOT_FOUND`: Requested resource not found
- `RESOURCE_CONFLICT`: Resource already exists
- `RATE_LIMIT_EXCEEDED`: Too many requests
- `SERVICE_UNAVAILABLE`: Service temporarily unavailable

## Rate Limiting

### Rate Limits
- **Authentication endpoints**: 5 requests per minute per IP
- **General API endpoints**: 100 requests per minute per user
- **Report generation**: 10 requests per hour per user
- **Bulk operations**: 5 requests per minute per user

### Rate Limit Headers
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642612200
```

### Rate Limit Exceeded Response
```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded. Try again later.",
    "details": {
      "limit": 100,
      "remaining": 0,
      "resetTime": "2024-01-19T11:00:00Z"
    }
  }
}
```

## API Versioning

### Version Strategy
- **Current Version**: v1
- **Version Header**: `Accept: application/vnd.verifywise.v1+json`
- **URL Versioning**: `/api/v1/...` (fallback)

### Backward Compatibility
- Breaking changes require new version
- Deprecated endpoints supported for 6 months
- Migration guides provided for version changes

## SDK and Client Libraries

### Official SDKs
- **JavaScript/TypeScript**: `@verifywise/sdk-js`
- **Python**: `verifywise-sdk`
- **Go**: `github.com/verifywise/sdk-go`

### Example Usage (JavaScript)
```javascript
import { VerifyWiseClient } from '@verifywise/sdk-js';

const client = new VerifyWiseClient({
  baseUrl: 'https://api.verifywise.com',
  apiKey: 'your-api-key'
});

// Create a project
const project = await client.projects.create({
  name: 'My AI Project',
  description: 'AI project description'
});

// Get projects
const projects = await client.projects.list({
  page: 1,
  limit: 10
});
```

## Testing

### API Testing
- **Postman Collection**: Available in `/docs/postman/`
- **OpenAPI Spec**: Available at `/api/docs/openapi.json`
- **Interactive Docs**: Available at `/api/docs/`

### Test Environments
- **Development**: `http://localhost:8080`
- **Staging**: `https://staging-api.verifywise.com`
- **Sandbox**: `https://sandbox-api.verifywise.com`

## Support

### Documentation
- **API Docs**: `/api/docs/`
- **Guides**: `/docs/guides/`
- **Examples**: `/docs/examples/`

### Support Channels
- **Email**: api-support@verifywise.com
- **Slack**: #api-support
- **GitHub Issues**: For SDK issues

### SLA
- **Uptime**: 99.9%
- **Response Time**: < 200ms (95th percentile)
- **Support Response**: < 24 hours