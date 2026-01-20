#!/usr/bin/env ts-node

/**
 * Test script for Risk Service event publishing and consumption
 * 
 * This script tests:
 * 1. Event publisher connection
 * 2. Event subscriber connection
 * 3. Publishing test events
 * 4. Consuming test events
 */

import { eventPublisher } from '../src/utils/eventPublisher';
import { eventSubscriber } from '../src/utils/eventSubscriber';
import logger from '../src/utils/logger';

async function testEventPublishing() {
  console.log('\n=== Testing Event Publishing ===\n');

  try {
    // Connect to event bus
    await eventPublisher.connect();
    console.log('✅ Event publisher connected');

    // Test publishing risk.identified event
    await eventPublisher.publish('risk.identified', {
      riskId: 'test-risk-123',
      title: 'Test Risk',
      description: 'This is a test risk',
      category: 'technical',
      severity: 'medium',
      likelihood: 'possible',
      riskScore: 50,
      relatedEntityType: 'project',
      relatedEntityId: 'test-project-123',
      ownerId: 'test-user-123',
    });
    console.log('✅ Published risk.identified event');

    // Test publishing vendor.added event
    await eventPublisher.publish('vendor.added', {
      vendorId: 'test-vendor-123',
      name: 'Test Vendor',
      description: 'This is a test vendor',
      riskLevel: 'low',
      complianceStatus: 'not_assessed',
      contactInfo: {
        email: 'test@vendor.com',
        phone: '123-456-7890',
      },
    });
    console.log('✅ Published vendor.added event');

    console.log('\n✅ Event publishing test completed successfully\n');
  } catch (error) {
    console.error('❌ Event publishing test failed:', error);
    throw error;
  }
}

async function testEventSubscription() {
  console.log('\n=== Testing Event Subscription ===\n');

  try {
    // Connect to event bus
    await eventSubscriber.connect();
    console.log('✅ Event subscriber connected');

    // Subscribe to events
    await eventSubscriber.subscribe();
    console.log('✅ Subscribed to events');

    console.log('\nSubscribed to the following event patterns:');
    console.log('  - project.created');
    console.log('  - model.registered');
    console.log('  - assessment.completed');

    console.log('\n✅ Event subscription test completed successfully\n');
    console.log('Note: The subscriber will continue running to process events.');
    console.log('Press Ctrl+C to stop.\n');

    // Keep the process running to receive events
    await new Promise(() => {}); // Never resolves
  } catch (error) {
    console.error('❌ Event subscription test failed:', error);
    throw error;
  }
}

async function testEventFlow() {
  console.log('\n=== Testing Complete Event Flow ===\n');

  try {
    // Connect publisher
    await eventPublisher.connect();
    console.log('✅ Event publisher connected');

    // Connect subscriber
    await eventSubscriber.connect();
    await eventSubscriber.subscribe();
    console.log('✅ Event subscriber connected and subscribed');

    // Wait a moment for connections to stabilize
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Publish a project.created event (which Risk Service should consume)
    console.log('\nPublishing project.created event...');
    await eventPublisher.publish('project.created', {
      projectId: 'test-project-456',
      name: 'Test Project',
      description: 'This is a test project',
      ownerId: 'test-user-456',
      complianceFrameworks: ['ISO 27001', 'NIST AI RMF'],
      startDate: new Date().toISOString(),
    });
    console.log('✅ Published project.created event');

    console.log('\nWaiting for event to be processed...');
    await new Promise(resolve => setTimeout(resolve, 3000));

    console.log('\n✅ Event flow test completed');
    console.log('Check the logs above to verify the event was processed.\n');
  } catch (error) {
    console.error('❌ Event flow test failed:', error);
    throw error;
  }
}

async function checkConnections() {
  console.log('\n=== Checking Event Bus Connections ===\n');

  try {
    // Try to connect publisher
    await eventPublisher.connect();
    const publisherConnected = eventPublisher.isEventBusConnected();
    console.log(`Publisher connected: ${publisherConnected ? '✅' : '❌'}`);

    // Try to connect subscriber
    await eventSubscriber.connect();
    const subscriberConnected = eventSubscriber.isEventBusConnected();
    console.log(`Subscriber connected: ${subscriberConnected ? '✅' : '❌'}`);

    if (publisherConnected && subscriberConnected) {
      console.log('\n✅ All connections successful\n');
    } else {
      console.log('\n❌ Some connections failed\n');
      console.log('Make sure RabbitMQ is running:');
      console.log('  docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management\n');
    }
  } catch (error) {
    console.error('❌ Connection check failed:', error);
    console.log('\nMake sure RabbitMQ is running:');
    console.log('  docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management\n');
    throw error;
  }
}

async function cleanup() {
  console.log('\nCleaning up connections...');
  try {
    await eventPublisher.close();
    await eventSubscriber.close();
    console.log('✅ Connections closed\n');
  } catch (error) {
    console.error('Error during cleanup:', error);
  }
}

// Main execution
async function main() {
  const command = process.argv[2] || 'help';

  try {
    switch (command) {
      case 'publish':
        await testEventPublishing();
        await cleanup();
        break;

      case 'subscribe':
        await testEventSubscription();
        // Don't cleanup - keep subscriber running
        break;

      case 'flow':
        await testEventFlow();
        await cleanup();
        break;

      case 'check':
        await checkConnections();
        await cleanup();
        break;

      case 'help':
      default:
        console.log('\nRisk Service Event Testing Script\n');
        console.log('Usage: npm run test:events <command>\n');
        console.log('Commands:');
        console.log('  check      - Check event bus connections');
        console.log('  publish    - Test event publishing');
        console.log('  subscribe  - Test event subscription (keeps running)');
        console.log('  flow       - Test complete event flow');
        console.log('  help       - Show this help message\n');
        console.log('Examples:');
        console.log('  npm run test:events check');
        console.log('  npm run test:events publish');
        console.log('  npm run test:events subscribe\n');
        break;
    }
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    await cleanup();
    process.exit(1);
  }
}

// Handle Ctrl+C gracefully
process.on('SIGINT', async () => {
  console.log('\n\nReceived SIGINT, shutting down...');
  await cleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n\nReceived SIGTERM, shutting down...');
  await cleanup();
  process.exit(0);
});

// Run main function
main().catch(async (error) => {
  console.error('Fatal error:', error);
  await cleanup();
  process.exit(1);
});
