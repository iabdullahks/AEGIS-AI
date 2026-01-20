import amqp from 'amqplib';

/**
 * Test script to publish events to RabbitMQ for testing event subscriptions
 */

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
const EXCHANGE = process.env.RABBITMQ_EXCHANGE || 'verifywise.events';

interface TestEvent {
  type: string;
  payload: Record<string, any>;
}

const testEvents: Record<string, TestEvent> = {
  'user.registered': {
    type: 'user.registered',
    payload: {
      userId: 'test-user-123',
      email: 'testuser@example.com',
      firstName: 'Test',
      lastName: 'User',
      organizationId: 'test-org-123',
    },
  },
  'project.created': {
    type: 'project.created',
    payload: {
      projectId: 'test-project-123',
      name: 'Test AI Project',
      ownerId: 'test-user-123',
      teamMembers: ['test-user-123', 'test-user-456'],
      organizationId: 'test-org-123',
    },
  },
  'task.assigned': {
    type: 'task.assigned',
    payload: {
      taskId: 'test-task-123',
      title: 'Complete Risk Assessment',
      assigneeId: 'test-user-123',
      assigneeEmail: 'testuser@example.com',
      assigneeName: 'Test User',
      assignedBy: 'test-user-456',
      projectId: 'test-project-123',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      priority: 'high',
    },
  },
  'risk.escalated': {
    type: 'risk.escalated',
    payload: {
      riskId: 'test-risk-123',
      title: 'Data Privacy Risk',
      severity: 'critical',
      previousSeverity: 'high',
      projectId: 'test-project-123',
      stakeholders: ['test-user-123', 'test-user-456'],
      description: 'Potential data privacy violation detected',
    },
  },
  'assessment.completed': {
    type: 'assessment.completed',
    payload: {
      assessmentId: 'test-assessment-123',
      projectId: 'test-project-123',
      framework: 'EU AI Act',
      completionPercentage: 100,
      complianceScore: 85,
      completedBy: 'test-user-123',
      completedAt: new Date().toISOString(),
    },
  },
  'policy.published': {
    type: 'policy.published',
    payload: {
      policyId: 'test-policy-123',
      title: 'AI Model Governance Policy',
      version: '1.0',
      effectiveDate: new Date().toISOString(),
      category: 'AI Governance',
      organizationId: 'test-org-123',
      publishedBy: 'test-user-123',
    },
  },
  'evaluation.completed': {
    type: 'evaluation.completed',
    payload: {
      evaluationId: 'test-eval-123',
      modelId: 'test-model-123',
      overallScore: 87.5,
      biasScore: 92,
      fairnessScore: 85,
      completedBy: 'test-user-123',
      completedAt: new Date().toISOString(),
    },
  },
};

async function publishEvent(eventType: string): Promise<void> {
  const testEvent = testEvents[eventType];
  if (!testEvent) {
    console.error(`Unknown event type: ${eventType}`);
    console.log('Available event types:', Object.keys(testEvents).join(', '));
    return;
  }

  try {
    console.log(`Connecting to RabbitMQ at ${RABBITMQ_URL}...`);
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    await channel.assertExchange(EXCHANGE, 'topic', { durable: true });

    const event = {
      id: `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: testEvent.type,
      source: 'test-script',
      timestamp: new Date().toISOString(),
      payload: testEvent.payload,
    };

    channel.publish(
      EXCHANGE,
      testEvent.type,
      Buffer.from(JSON.stringify(event)),
      { persistent: true }
    );

    console.log('\n✅ Test event published successfully!');
    console.log('\nEvent Details:');
    console.log('  ID:', event.id);
    console.log('  Type:', event.type);
    console.log('  Source:', event.source);
    console.log('  Timestamp:', event.timestamp);
    console.log('\nPayload:');
    console.log(JSON.stringify(event.payload, null, 2));

    await channel.close();
    await connection.close();
  } catch (error) {
    console.error('❌ Failed to publish event:', error);
    throw error;
  }
}

async function publishAllEvents(): Promise<void> {
  console.log('Publishing all test events...\n');

  for (const eventType of Object.keys(testEvents)) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Publishing: ${eventType}`);
    console.log('='.repeat(60));

    try {
      await publishEvent(eventType);
      // Wait a bit between events
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`Failed to publish ${eventType}:`, error);
    }
  }

  console.log('\n✅ All test events published!');
}

// Main execution
const args = process.argv.slice(2);
const command = args[0];

if (!command) {
  console.log('Usage:');
  console.log('  npm run test:events <event-type>');
  console.log('  npm run test:events all');
  console.log('\nAvailable event types:');
  Object.keys(testEvents).forEach((type) => {
    console.log(`  - ${type}`);
  });
  process.exit(1);
}

if (command === 'all') {
  publishAllEvents()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Error:', error);
      process.exit(1);
    });
} else {
  publishEvent(command)
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Error:', error);
      process.exit(1);
    });
}
