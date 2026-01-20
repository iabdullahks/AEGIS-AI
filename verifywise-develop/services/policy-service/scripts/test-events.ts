import { eventPublisher } from '../src/utils/eventPublisher';
import { eventSubscriber } from '../src/utils/eventSubscriber';
import logger from '../src/utils/logger';

/**
 * Test script for event publishing and consumption
 * 
 * This script tests:
 * 1. Event publisher connection
 * 2. Event subscriber connection
 * 3. Publishing test events
 * 4. Consuming test events
 */

async function testEventPublishing() {
  console.log('\n=== Testing Event Publishing ===\n');

  try {
    // Connect event publisher
    await eventPublisher.connect();
    console.log('✓ Event publisher connected');

    // Test publishing policy.created event
    await eventPublisher.publish('policy.created', {
      policyId: 'test-policy-123',
      title: 'Test Policy',
      description: 'This is a test policy',
      category: 'security',
      status: 'draft',
      ownerId: 'test-user-456',
      version: '1.0.0',
      createdAt: new Date().toISOString(),
    }, {
      userId: 'test-user-456',
    });
    console.log('✓ Published policy.created event');

    // Test publishing policy.updated event
    await eventPublisher.publish('policy.updated', {
      policyId: 'test-policy-123',
      title: 'Updated Test Policy',
      description: 'This is an updated test policy',
      category: 'security',
      status: 'draft',
      version: '1.0.1',
      updatedAt: new Date().toISOString(),
      changes: { title: 'Updated Test Policy' },
    }, {
      userId: 'test-user-456',
    });
    console.log('✓ Published policy.updated event');

    // Test publishing policy.approved event
    await eventPublisher.publish('policy.approved', {
      policyId: 'test-policy-123',
      title: 'Updated Test Policy',
      category: 'security',
      version: '1.0.1',
      approvedBy: 'approver-789',
      approvedAt: new Date().toISOString(),
      ownerId: 'test-user-456',
    }, {
      userId: 'approver-789',
    });
    console.log('✓ Published policy.approved event');

    // Test publishing policy.published event
    await eventPublisher.publish('policy.published', {
      policyId: 'test-policy-123',
      title: 'Updated Test Policy',
      description: 'This is an updated test policy',
      category: 'security',
      version: '1.0.1',
      effectiveDate: new Date().toISOString(),
      expiryDate: null,
      ownerId: 'test-user-456',
      content: 'Policy content here...',
    });
    console.log('✓ Published policy.published event');

    // Test publishing policy.archived event
    await eventPublisher.publish('policy.archived', {
      policyId: 'test-policy-123',
      title: 'Updated Test Policy',
      category: 'security',
      version: '1.0.1',
      ownerId: 'test-user-456',
      archivedAt: new Date().toISOString(),
    });
    console.log('✓ Published policy.archived event');

    // Test publishing policy.acknowledged event
    await eventPublisher.publish('policy.acknowledged', {
      acknowledgmentId: 'ack-999',
      policyId: 'test-policy-123',
      policyTitle: 'Updated Test Policy',
      userId: 'user-111',
      version: '1.0.1',
      acknowledgedAt: new Date().toISOString(),
    }, {
      userId: 'user-111',
    });
    console.log('✓ Published policy.acknowledged event');

    console.log('\n✓ All events published successfully\n');
  } catch (error) {
    console.error('✗ Error publishing events:', error);
    throw error;
  }
}

async function testEventSubscription() {
  console.log('\n=== Testing Event Subscription ===\n');

  try {
    // Connect event subscriber
    await eventSubscriber.connect();
    console.log('✓ Event subscriber connected');

    // Subscribe to events
    await eventSubscriber.subscribe();
    console.log('✓ Event subscriber subscribed to events');

    console.log('\nSubscribed to the following event patterns:');
    console.log('  - project.created');
    console.log('  - assessment.completed');

    console.log('\nEvent subscriber is now listening for events...');
    console.log('(Press Ctrl+C to stop)\n');

    // Keep the process running to receive events
    await new Promise(() => {}); // Never resolves
  } catch (error) {
    console.error('✗ Error with event subscription:', error);
    throw error;
  }
}

async function testEventBusConnection() {
  console.log('\n=== Testing Event Bus Connection ===\n');

  try {
    // Test publisher connection
    await eventPublisher.connect();
    const publisherConnected = eventPublisher.isEventBusConnected();
    console.log(`Event Publisher Connected: ${publisherConnected ? '✓' : '✗'}`);

    // Test subscriber connection
    await eventSubscriber.connect();
    const subscriberConnected = eventSubscriber.isEventBusConnected();
    console.log(`Event Subscriber Connected: ${subscriberConnected ? '✓' : '✗'}`);

    if (publisherConnected && subscriberConnected) {
      console.log('\n✓ Event bus connection test passed\n');
    } else {
      console.log('\n✗ Event bus connection test failed\n');
      process.exit(1);
    }
  } catch (error) {
    console.error('✗ Error testing event bus connection:', error);
    throw error;
  }
}

async function publishTestProjectCreatedEvent() {
  console.log('\n=== Publishing Test project.created Event ===\n');

  try {
    await eventPublisher.connect();

    // Simulate a project.created event from Project Service
    await eventPublisher.publish('project.created', {
      projectId: 'test-project-789',
      name: 'Test AI Project',
      description: 'A test project for AI governance',
      ownerId: 'test-user-456',
      complianceFrameworks: ['EU AI Act', 'ISO 42001', 'NIST AI RMF'],
      startDate: new Date().toISOString(),
    }, {
      userId: 'test-user-456',
      source: 'test-script',
    });

    console.log('✓ Published test project.created event');
    console.log('  This event should trigger policy suggestions in the Policy Service');
    console.log('\n');
  } catch (error) {
    console.error('✗ Error publishing test event:', error);
    throw error;
  }
}

async function publishTestAssessmentCompletedEvent() {
  console.log('\n=== Publishing Test assessment.completed Event ===\n');

  try {
    await eventPublisher.connect();

    // Simulate an assessment.completed event from Project Service
    await eventPublisher.publish('assessment.completed', {
      assessmentId: 'test-assessment-999',
      projectId: 'test-project-789',
      framework: 'EU AI Act',
      status: 'completed',
      completionPercentage: 100,
      questions: [
        {
          id: 'q1',
          question: 'Does the AI system have adequate documentation?',
          answer: 'Partially',
          score: 45,
          riskLevel: 'high',
        },
      ],
      identifiedRisks: [
        {
          title: 'Documentation Gap',
          description: 'AI system documentation is incomplete',
          category: 'compliance',
          severity: 'high',
        },
      ],
      policyGaps: [
        {
          area: 'Documentation',
          description: 'Missing comprehensive AI documentation policy',
          recommendedPolicies: ['AI Documentation Policy', 'Model Card Policy'],
        },
      ],
    }, {
      userId: 'test-user-456',
      source: 'test-script',
    });

    console.log('✓ Published test assessment.completed event');
    console.log('  This event should trigger policy gap analysis in the Policy Service');
    console.log('\n');
  } catch (error) {
    console.error('✗ Error publishing test event:', error);
    throw error;
  }
}

// Main execution
async function main() {
  const command = process.argv[2];

  try {
    switch (command) {
      case 'publish':
        await testEventPublishing();
        await eventPublisher.close();
        break;

      case 'subscribe':
        await testEventSubscription();
        break;

      case 'connection':
        await testEventBusConnection();
        await eventPublisher.close();
        await eventSubscriber.close();
        break;

      case 'project-created':
        await publishTestProjectCreatedEvent();
        await eventPublisher.close();
        break;

      case 'assessment-completed':
        await publishTestAssessmentCompletedEvent();
        await eventPublisher.close();
        break;

      case 'all':
        await testEventBusConnection();
        await testEventPublishing();
        await publishTestProjectCreatedEvent();
        await publishTestAssessmentCompletedEvent();
        console.log('\n✓ All tests completed successfully\n');
        await eventPublisher.close();
        await eventSubscriber.close();
        break;

      default:
        console.log('Usage: npm run test:events <command>');
        console.log('\nCommands:');
        console.log('  publish              - Test publishing all policy events');
        console.log('  subscribe            - Test event subscription (keeps running)');
        console.log('  connection           - Test event bus connection');
        console.log('  project-created      - Publish test project.created event');
        console.log('  assessment-completed - Publish test assessment.completed event');
        console.log('  all                  - Run all tests');
        console.log('\nExamples:');
        console.log('  npm run test:events publish');
        console.log('  npm run test:events subscribe');
        console.log('  npm run test:events all');
        process.exit(0);
    }

    if (command !== 'subscribe') {
      process.exit(0);
    }
  } catch (error) {
    logger.error('Test failed:', error);
    process.exit(1);
  }
}

main();
