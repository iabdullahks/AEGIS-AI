/**
 * Test script for event subscription functionality
 * This script can be used to test the event subscription without running the full service
 */

import { eventSubscriber } from './utils/eventSubscriber';
import { EventHandlerService } from './services/EventHandlerService';
import { DomainEvent, EventTypes } from './types/events';
import logger from './utils/logger';

async function testEventSubscription() {
  try {
    logger.info('Starting event subscription test');

    // Initialize event subscriber
    await eventSubscriber.connect();
    logger.info('Event subscriber connected successfully');

    // Create a test event handler
    const eventHandler = new EventHandlerService();

    // Create a mock event to test processing
    const mockEvent: DomainEvent = {
      id: 'test-event-123',
      type: EventTypes.PROJECT_CREATED,
      source: 'test-service',
      timestamp: new Date(),
      correlationId: 'test-correlation-123',
      payload: {
        projectId: 'project-123',
        name: 'Test Project',
        ownerId: 'user-123',
        createdAt: new Date(),
      },
      metadata: {
        version: '1.0',
        retryCount: 0,
        userId: 'user-123',
      },
    };

    // Test event processing
    logger.info('Testing event processing...');
    
    // Test activity log storage
    await eventHandler.storeActivityLog(mockEvent);
    logger.info('Activity log storage test completed');

    // Test metrics update
    await eventHandler.updateMetrics(mockEvent);
    logger.info('Metrics update test completed');

    // Test cache invalidation
    await eventHandler.invalidateDashboardCache(mockEvent);
    logger.info('Cache invalidation test completed');

    // Get subscription stats
    const stats = eventSubscriber.getSubscriptionStats();
    logger.info('Subscription stats:', stats);

    logger.info('Event subscription test completed successfully');
  } catch (error) {
    logger.error('Event subscription test failed:', error);
  } finally {
    // Clean up
    await eventSubscriber.close();
    logger.info('Event subscriber closed');
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testEventSubscription()
    .then(() => {
      logger.info('Test completed');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Test failed:', error);
      process.exit(1);
    });
}

export { testEventSubscription };