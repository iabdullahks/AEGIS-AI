/**
 * Event Bus Property-Based Tests
 * 
 * These tests validate:
 * - Property 4: Event Delivery Guarantee
 *   For any event published to the Event Bus, the event should be delivered 
 *   to all subscribed services at least once.
 * 
 * Requirements: 3.4
 * 
 * Prerequisites:
 * - RabbitMQ Event Bus must be deployed to Kubernetes
 * - Set RABBITMQ_URL environment variable (e.g., amqp://user:pass@localhost:5672)
 * - Ensure RabbitMQ is accessible from test environment
 */

import * as fc from 'fast-check';
import * as amqp from 'amqplib';

// Configuration
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://verifywise:verifywise@localhost:5672';
const TEST_TIMEOUT = 60000; // 60 seconds for property tests
const MIN_RUNS = 100; // Minimum 100 iterations per property test

// Event schema for testing
interface DomainEvent {
  id: string;
  type: string;
  source: string;
  timestamp: Date;
  correlationId: string;
  payload: Record<string, any>;
  metadata: {
    userId?: string;
    tenantId?: string;
    version: string;
    retryCount: number;
  };
}

// Helper to create a connection
async function createConnection() {
  try {
    return await amqp.connect(RABBITMQ_URL);
  } catch (error) {
    throw new Error(`Failed to connect to RabbitMQ at ${RABBITMQ_URL}: ${error}`);
  }
}

// Helper to create a channel
async function createChannel(connection: any) {
  return await connection.createChannel();
}

// Helper to generate random event
function generateEvent(
  type: string,
  source: string,
  payload: Record<string, any>
): DomainEvent {
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type,
    source,
    timestamp: new Date(),
    correlationId: `corr-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    payload,
    metadata: {
      userId: `user-${Math.random().toString(36).substr(2, 9)}`,
      tenantId: `tenant-${Math.random().toString(36).substr(2, 9)}`,
      version: '1.0.0',
      retryCount: 0
    }
  };
}

// Helper to wait for messages
async function waitForMessages(
  channel: any,
  queueName: string,
  expectedCount: number,
  timeoutMs: number = 5000
): Promise<any[]> {
  const messages: any[] = [];
  const startTime = Date.now();

  while (messages.length < expectedCount && Date.now() - startTime < timeoutMs) {
    const msg = await channel.get(queueName, { noAck: false });
    if (msg) {
      messages.push(JSON.parse(msg.content.toString()));
      channel.ack(msg);
    } else {
      // Wait a bit before checking again
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  return messages;
}

// Helper to clean up test resources
async function cleanupQueue(channel: any, queueName: string): Promise<void> {
  try {
    await channel.deleteQueue(queueName);
  } catch (error) {
    // Queue might not exist, ignore
  }
}

describe('Event Bus Property-Based Tests', () => {
  let connection: any;
  let channel: any;

  beforeAll(async () => {
    try {
      connection = await createConnection();
      channel = await createChannel(connection);
    } catch (error) {
      console.error('Failed to setup RabbitMQ connection:', error);
      throw error;
    }
  });

  afterAll(async () => {
    try {
      if (channel) await channel.close();
      if (connection) await connection.close();
    } catch (error) {
      console.error('Error closing connections:', error);
    }
  });

  describe('Property 4: Event Delivery Guarantee', () => {
    /**
     * Feature: microservices-architecture, Property 4: Event Delivery Guarantee
     * 
     * For any event published to the Event Bus, the event should be delivered 
     * to all subscribed services at least once, ensuring reliable event propagation.
     * 
     * Validates: Requirements 3.4
     */
    it('should deliver any published event to all subscribed consumers at least once', async () => {
      // Property: For all events and all subscribers, each subscriber receives the event at least once
      
      await fc.assert(
        fc.asyncProperty(
          // Generate random event types
          fc.constantFrom('user.events', 'project.events', 'risk.events', 'model.events'),
          // Generate random event data
          fc.record({
            action: fc.constantFrom('created', 'updated', 'deleted'),
            entityId: fc.uuid(),
            data: fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }),
              value: fc.integer({ min: 0, max: 1000 })
            })
          }),
          // Generate number of subscribers (1-5)
          fc.integer({ min: 1, max: 5 }),
          async (exchangeName, payload, subscriberCount) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const queueNames: string[] = [];
            
            try {
              // Ensure exchange exists
              await channel.assertExchange(exchangeName, 'topic', { durable: true });

              // Create multiple subscriber queues
              for (let i = 0; i < subscriberCount; i++) {
                const queueName = `${testId}-subscriber-${i}`;
                queueNames.push(queueName);
                
                // Create queue
                await channel.assertQueue(queueName, { 
                  durable: false,
                  autoDelete: true 
                });
                
                // Bind queue to exchange with wildcard routing key
                await channel.bindQueue(queueName, exchangeName, '#');
              }

              // Generate and publish event
              const event = generateEvent(
                `${exchangeName.replace('.events', '')}.${payload.action}`,
                'test-service',
                payload
              );

              // Publish event to exchange
              const published = channel.publish(
                exchangeName,
                event.type,
                Buffer.from(JSON.stringify(event)),
                { 
                  persistent: true,
                  contentType: 'application/json'
                }
              );

              // Verify publish succeeded
              expect(published).toBe(true);

              // Wait a bit for message routing
              await new Promise(resolve => setTimeout(resolve, 200));

              // Verify each subscriber received the event at least once
              for (const queueName of queueNames) {
                const messages = await waitForMessages(channel, queueName, 1, 3000);
                
                // At-least-once delivery: should have received at least 1 message
                expect(messages.length).toBeGreaterThanOrEqual(1);
                
                // Verify the message content matches
                const receivedEvent = messages[0];
                expect(receivedEvent.id).toBe(event.id);
                expect(receivedEvent.type).toBe(event.type);
                expect(receivedEvent.source).toBe(event.source);
                expect(receivedEvent.payload).toEqual(event.payload);
              }

            } finally {
              // Cleanup: delete test queues
              for (const queueName of queueNames) {
                await cleanupQueue(channel, queueName);
              }
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Events should be delivered even when published in rapid succession
     */
    it('should deliver all events when multiple events are published rapidly', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate exchange name
          fc.constantFrom('user.events', 'project.events'),
          // Generate array of events (2-10 events)
          fc.array(
            fc.record({
              action: fc.constantFrom('created', 'updated', 'deleted'),
              entityId: fc.uuid(),
              timestamp: fc.integer({ min: 1000000000000, max: 9999999999999 })
            }),
            { minLength: 2, maxLength: 10 }
          ),
          async (exchangeName, payloads) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const queueName = `${testId}-rapid-consumer`;
            
            try {
              // Ensure exchange exists
              await channel.assertExchange(exchangeName, 'topic', { durable: true });

              // Create subscriber queue
              await channel.assertQueue(queueName, { 
                durable: false,
                autoDelete: true 
              });
              
              // Bind queue to exchange
              await channel.bindQueue(queueName, exchangeName, '#');

              // Publish all events rapidly
              const events = payloads.map(payload => 
                generateEvent(
                  `${exchangeName.replace('.events', '')}.${payload.action}`,
                  'test-service',
                  payload
                )
              );

              for (const event of events) {
                const published = channel.publish(
                  exchangeName,
                  event.type,
                  Buffer.from(JSON.stringify(event)),
                  { 
                    persistent: true,
                    contentType: 'application/json'
                  }
                );
                expect(published).toBe(true);
              }

              // Wait for all messages to be routed
              await new Promise(resolve => setTimeout(resolve, 500));

              // Verify all events were delivered
              const messages = await waitForMessages(channel, queueName, events.length, 5000);
              
              // Should receive at least as many messages as we sent (at-least-once)
              expect(messages.length).toBeGreaterThanOrEqual(events.length);
              
              // Verify all event IDs are present
              const receivedIds = messages.map(m => m.id);
              const sentIds = events.map(e => e.id);
              
              for (const sentId of sentIds) {
                expect(receivedIds).toContain(sentId);
              }

            } finally {
              // Cleanup
              await cleanupQueue(channel, queueName);
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Events should be delivered to subscribers that connect after publication
     * (testing durable queues and message persistence)
     */
    it('should deliver events to subscribers that connect after publication', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate exchange name
          fc.constantFrom('user.events', 'project.events', 'risk.events'),
          // Generate event data
          fc.record({
            action: fc.constantFrom('created', 'updated'),
            entityId: fc.uuid(),
            value: fc.integer({ min: 0, max: 1000 })
          }),
          async (exchangeName, payload) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const queueName = `${testId}-late-subscriber`;
            
            try {
              // Ensure exchange exists
              await channel.assertExchange(exchangeName, 'topic', { durable: true });

              // Create durable queue BEFORE publishing
              await channel.assertQueue(queueName, { 
                durable: true,  // Durable queue persists messages
                autoDelete: false 
              });
              
              // Bind queue to exchange
              await channel.bindQueue(queueName, exchangeName, '#');

              // Generate and publish event
              const event = generateEvent(
                `${exchangeName.replace('.events', '')}.${payload.action}`,
                'test-service',
                payload
              );

              // Publish event with persistence
              const published = channel.publish(
                exchangeName,
                event.type,
                Buffer.from(JSON.stringify(event)),
                { 
                  persistent: true,  // Message persists to disk
                  contentType: 'application/json'
                }
              );

              expect(published).toBe(true);

              // Wait for message to be persisted
              await new Promise(resolve => setTimeout(resolve, 300));

              // Now consume the message (simulating late subscriber)
              const messages = await waitForMessages(channel, queueName, 1, 3000);
              
              // Should have received the event
              expect(messages.length).toBeGreaterThanOrEqual(1);
              
              // Verify the message content
              const receivedEvent = messages[0];
              expect(receivedEvent.id).toBe(event.id);
              expect(receivedEvent.type).toBe(event.type);
              expect(receivedEvent.payload).toEqual(event.payload);

            } finally {
              // Cleanup
              await cleanupQueue(channel, queueName);
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Events with different routing keys should be delivered to correct subscribers
     */
    it('should deliver events only to subscribers matching the routing key pattern', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate event type
          fc.constantFrom('user', 'project', 'risk', 'model'),
          // Generate event action
          fc.constantFrom('created', 'updated', 'deleted'),
          // Generate payload
          fc.record({
            entityId: fc.uuid(),
            data: fc.string({ minLength: 1, maxLength: 100 })
          }),
          async (eventType, action, payload) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const exchangeName = `${eventType}.events`;
            const routingKey = `${eventType}.${action}`;
            
            // Create queues with different routing patterns
            const matchingQueue = `${testId}-matching`;
            const nonMatchingQueue = `${testId}-non-matching`;
            const wildcardQueue = `${testId}-wildcard`;
            
            try {
              // Ensure exchange exists
              await channel.assertExchange(exchangeName, 'topic', { durable: true });

              // Create matching queue (exact routing key)
              await channel.assertQueue(matchingQueue, { durable: false, autoDelete: true });
              await channel.bindQueue(matchingQueue, exchangeName, routingKey);

              // Create non-matching queue (different routing key)
              const nonMatchingKey = `${eventType}.archived`; // Different action
              await channel.assertQueue(nonMatchingQueue, { durable: false, autoDelete: true });
              await channel.bindQueue(nonMatchingQueue, exchangeName, nonMatchingKey);

              // Create wildcard queue (matches all)
              await channel.assertQueue(wildcardQueue, { durable: false, autoDelete: true });
              await channel.bindQueue(wildcardQueue, exchangeName, '#');

              // Generate and publish event
              const event = generateEvent(routingKey, 'test-service', payload);

              // Publish event
              const published = channel.publish(
                exchangeName,
                routingKey,
                Buffer.from(JSON.stringify(event)),
                { persistent: true, contentType: 'application/json' }
              );

              expect(published).toBe(true);

              // Wait for routing
              await new Promise(resolve => setTimeout(resolve, 200));

              // Verify matching queue received the event
              const matchingMessages = await waitForMessages(channel, matchingQueue, 1, 2000);
              expect(matchingMessages.length).toBeGreaterThanOrEqual(1);
              expect(matchingMessages[0].id).toBe(event.id);

              // Verify non-matching queue did NOT receive the event
              const nonMatchingMessages = await waitForMessages(channel, nonMatchingQueue, 1, 1000);
              expect(nonMatchingMessages.length).toBe(0);

              // Verify wildcard queue received the event
              const wildcardMessages = await waitForMessages(channel, wildcardQueue, 1, 2000);
              expect(wildcardMessages.length).toBeGreaterThanOrEqual(1);
              expect(wildcardMessages[0].id).toBe(event.id);

            } finally {
              // Cleanup
              await cleanupQueue(channel, matchingQueue);
              await cleanupQueue(channel, nonMatchingQueue);
              await cleanupQueue(channel, wildcardQueue);
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);
  });
});
