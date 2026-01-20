/**
 * Automation Rules Engine Examples
 * 
 * This file demonstrates how to create and use automation rules
 * with the Notification Service.
 */

import {
  AutomationRuleCreationAttributes,
  TriggerType,
  ActionType,
  ConditionOperator,
  AutomationRuleStatus,
} from '../src/models/AutomationRule';

/**
 * Example 1: Send email when a user registers
 */
export const userRegistrationEmailRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Send Welcome Email on User Registration',
  description: 'Automatically send a welcome email when a new user registers',
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'user.registered',
    eventSource: 'auth-service',
  },
  conditions: [
    {
      field: 'eventPayload.email',
      operator: ConditionOperator.EXISTS,
      value: null,
    },
  ],
  actions: [
    {
      type: ActionType.SEND_EMAIL,
      config: {
        to: '{{eventPayload.email}}',
        subject: 'Welcome to VerifyWise!',
        body: `
          <h1>Welcome {{eventPayload.firstName}}!</h1>
          <p>Thank you for registering with VerifyWise.</p>
          <p>We're excited to have you on board.</p>
        `,
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 10,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example 2: Send Slack notification when a high-priority risk is identified
 */
export const highPriorityRiskSlackRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Notify Team of High-Priority Risks',
  description: 'Send Slack notification when a high or critical risk is identified',
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'risk.identified',
    eventSource: 'risk-service',
  },
  conditions: [
    {
      field: 'eventPayload.severity',
      operator: ConditionOperator.IN,
      value: ['high', 'critical'],
    },
  ],
  actions: [
    {
      type: ActionType.SEND_SLACK,
      config: {
        channel: '#risk-alerts',
        message: `
🚨 *High Priority Risk Identified*

*Risk:* {{eventPayload.title}}
*Severity:* {{eventPayload.severity}}
*Description:* {{eventPayload.description}}
*Project:* {{eventPayload.projectName}}

Please review immediately.
        `,
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 20,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example 3: Trigger webhook when assessment is completed
 */
export const assessmentCompletedWebhookRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Trigger External System on Assessment Completion',
  description: 'Call external webhook when an assessment is completed',
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'assessment.completed',
    eventSource: 'project-service',
  },
  conditions: [
    {
      field: 'eventPayload.completionPercentage',
      operator: ConditionOperator.EQUALS,
      value: 100,
    },
  ],
  actions: [
    {
      type: ActionType.TRIGGER_WEBHOOK,
      config: {
        url: 'https://external-system.example.com/api/assessments',
        method: 'POST',
        headers: {
          'X-API-Key': 'your-api-key',
        },
        payload: {
          assessmentId: '{{eventPayload.id}}',
          projectId: '{{eventPayload.projectId}}',
          framework: '{{eventPayload.framework}}',
          completedAt: '{{eventTimestamp}}',
        },
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 15,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example 4: Multi-action rule - Email and Slack notification
 */
export const projectCreatedMultiActionRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Notify Team of New Project',
  description: 'Send both email and Slack notification when a new project is created',
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'project.created',
    eventSource: 'project-service',
  },
  conditions: [],
  actions: [
    {
      type: ActionType.SEND_EMAIL,
      config: {
        to: '{{eventPayload.ownerEmail}}',
        subject: 'New Project Created: {{eventPayload.name}}',
        body: `
          <h2>Project Created Successfully</h2>
          <p><strong>Project Name:</strong> {{eventPayload.name}}</p>
          <p><strong>Description:</strong> {{eventPayload.description}}</p>
          <p><strong>Start Date:</strong> {{eventPayload.startDate}}</p>
        `,
      },
    },
    {
      type: ActionType.SEND_SLACK,
      config: {
        channel: '#projects',
        message: `
📋 *New Project Created*

*Name:* {{eventPayload.name}}
*Owner:* {{eventPayload.ownerName}}
*Start Date:* {{eventPayload.startDate}}
        `,
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 10,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example 5: Complex conditions with AND/OR logic
 */
export const complexConditionsRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Alert on Critical Model Issues',
  description: 'Send alert when model has low accuracy OR high bias',
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'evaluation.completed',
    eventSource: 'evaluation-service',
  },
  conditions: [
    {
      field: 'eventPayload.results.accuracy',
      operator: ConditionOperator.LESS_THAN,
      value: 0.7,
      logicalOperator: 'OR',
    },
    {
      field: 'eventPayload.results.biasScore',
      operator: ConditionOperator.GREATER_THAN,
      value: 0.5,
    },
  ],
  actions: [
    {
      type: ActionType.SEND_EMAIL,
      config: {
        to: '{{eventPayload.modelOwnerEmail}}',
        subject: '⚠️ Model Quality Alert: {{eventPayload.modelName}}',
        body: `
          <h2>Model Quality Alert</h2>
          <p>Your model <strong>{{eventPayload.modelName}}</strong> has quality issues:</p>
          <ul>
            <li>Accuracy: {{eventPayload.results.accuracy}}</li>
            <li>Bias Score: {{eventPayload.results.biasScore}}</li>
          </ul>
          <p>Please review and address these issues.</p>
        `,
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 25,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example 6: Webhook trigger rule
 */
export const webhookTriggerRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Process External System Webhook',
  description: 'Process data from external system webhook',
  triggerType: TriggerType.WEBHOOK,
  triggerConfig: {
    webhookId: '123e4567-e89b-12d3-a456-426614174010',
  },
  conditions: [
    {
      field: 'webhookPayload.status',
      operator: ConditionOperator.EQUALS,
      value: 'completed',
    },
  ],
  actions: [
    {
      type: ActionType.SEND_SLACK,
      config: {
        channel: '#integrations',
        message: `
📥 *External System Update*

*Status:* {{webhookPayload.status}}
*Data:* {{webhookPayload.data}}
        `,
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 10,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example 7: Schedule trigger rule (for future implementation)
 */
export const scheduledReportRule: AutomationRuleCreationAttributes = {
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Weekly Risk Summary Report',
  description: 'Send weekly summary of all risks',
  triggerType: TriggerType.SCHEDULE,
  triggerConfig: {
    cron: '0 9 * * 1', // Every Monday at 9 AM
  },
  conditions: [],
  actions: [
    {
      type: ActionType.SEND_EMAIL,
      config: {
        to: 'team@example.com',
        subject: 'Weekly Risk Summary - {{executionTime}}',
        template: 'weekly-risk-summary',
      },
    },
  ],
  status: AutomationRuleStatus.ACTIVE,
  priority: 5,
  createdBy: '123e4567-e89b-12d3-a456-426614174001',
};

/**
 * Example usage with the API
 */
export const exampleApiUsage = `
// Create a new automation rule
POST /api/automation-rules
{
  "organizationId": "123e4567-e89b-12d3-a456-426614174000",
  "name": "Send Welcome Email on User Registration",
  "description": "Automatically send a welcome email when a new user registers",
  "triggerType": "event",
  "triggerConfig": {
    "eventType": "user.registered",
    "eventSource": "auth-service"
  },
  "conditions": [
    {
      "field": "eventPayload.email",
      "operator": "exists",
      "value": null
    }
  ],
  "actions": [
    {
      "type": "send_email",
      "config": {
        "to": "{{eventPayload.email}}",
        "subject": "Welcome to VerifyWise!",
        "body": "<h1>Welcome {{eventPayload.firstName}}!</h1>"
      }
    }
  ],
  "status": "active",
  "priority": 10,
  "createdBy": "123e4567-e89b-12d3-a456-426614174001"
}

// Get all automation rules for an organization
GET /api/automation-rules/organization/123e4567-e89b-12d3-a456-426614174000

// Get a specific automation rule
GET /api/automation-rules/123e4567-e89b-12d3-a456-426614174010

// Update an automation rule
PUT /api/automation-rules/123e4567-e89b-12d3-a456-426614174010
{
  "status": "paused"
}

// Pause an automation rule
POST /api/automation-rules/123e4567-e89b-12d3-a456-426614174010/pause

// Resume an automation rule
POST /api/automation-rules/123e4567-e89b-12d3-a456-426614174010/resume

// Test an automation rule without saving
POST /api/automation-rules/test
{
  "rule": {
    "name": "Test Rule",
    "triggerType": "event",
    "triggerConfig": { "eventType": "test.event" },
    "conditions": [],
    "actions": [
      {
        "type": "send_email",
        "config": {
          "to": "test@example.com",
          "subject": "Test",
          "body": "Test email"
        }
      }
    ]
  },
  "context": {
    "event": {
      "type": "test.event",
      "payload": { "test": "data" },
      "source": "test",
      "timestamp": "2024-01-15T10:00:00Z"
    }
  }
}

// Validate an automation rule
POST /api/automation-rules/validate
{
  "name": "Test Rule",
  "triggerType": "event",
  "triggerConfig": { "eventType": "test.event" },
  "conditions": [],
  "actions": [
    {
      "type": "send_email",
      "config": {
        "to": "test@example.com",
        "subject": "Test",
        "body": "Test email"
      }
    }
  ]
}

// Get execution statistics
GET /api/automation-rules/123e4567-e89b-12d3-a456-426614174010/stats

// Delete an automation rule
DELETE /api/automation-rules/123e4567-e89b-12d3-a456-426614174010
`;
