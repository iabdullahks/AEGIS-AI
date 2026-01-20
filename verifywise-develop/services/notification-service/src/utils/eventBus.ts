import amqp, { Channel, Connection } from 'amqplib';
import { config } from '../config';
import { logger } from './logger';
import { getTraceContext } from './tracing';
import { eventsReceivedTotal, eventProcessingDuration } from './metrics';

let connection: Connection | null = null;
let channel: Channel | null = null;

export async function connectEventBus(): Promise<void> {
  try {
    const conn = await amqp.connect(config.rabbitmq.url);
    connection = conn as any; // Type assertion for amqplib compatibility
    channel = await conn.createChannel();

    await channel.assertExchange(config.rabbitmq.exchange, 'topic', { durable: true });
    await channel.assertQueue(config.rabbitmq.queue, { durable: true });

    logger.info('Event bus connected successfully');
  } catch (error) {
    logger.error('Failed to connect to event bus:', error);
    throw error;
  }
}

export async function publishEvent(eventType: string, payload: any): Promise<void> {
  if (!channel) {
    logger.error('Event bus channel not initialized');
    return;
  }

  try {
    const traceContext = getTraceContext();
    const event = {
      id: generateEventId(),
      type: eventType,
      source: config.serviceName,
      timestamp: new Date().toISOString(),
      payload,
      metadata: {
        correlationId: traceContext?.correlationId,
        spanId: traceContext?.spanId,
        traceId: traceContext?.traceId,
      },
    };

    channel.publish(
      config.rabbitmq.exchange,
      eventType,
      Buffer.from(JSON.stringify(event)),
      { persistent: true }
    );

    logger.info(`Event published: ${eventType}`, { eventId: event.id });
  } catch (error) {
    logger.error(`Failed to publish event ${eventType}:`, error);
  }
}

export async function subscribeToEvent(
  eventType: string,
  handler: (event: any) => Promise<void>
): Promise<void> {
  if (!channel) {
    logger.error('Event bus channel not initialized');
    return;
  }

  try {
    await channel.bindQueue(config.rabbitmq.queue, config.rabbitmq.exchange, eventType);

    channel.consume(config.rabbitmq.queue, async (msg) => {
      if (msg) {
        const startTime = Date.now();
        try {
          const event = JSON.parse(msg.content.toString());
          logger.info(`Event received: ${event.type}`, { eventId: event.id });

          // Track event received
          eventsReceivedTotal.inc({ event_type: event.type });

          await handler(event);

          channel!.ack(msg);

          // Track processing duration
          const duration = (Date.now() - startTime) / 1000;
          eventProcessingDuration.observe({ event_type: event.type }, duration);
        } catch (error) {
          logger.error('Error processing event:', error);
          channel!.nack(msg, false, false); // Don't requeue

          // Track processing duration even on failure
          const duration = (Date.now() - startTime) / 1000;
          eventProcessingDuration.observe({ event_type: 'unknown' }, duration);
        }
      }
    });

    logger.info(`Subscribed to event: ${eventType}`);
  } catch (error) {
    logger.error(`Failed to subscribe to event ${eventType}:`, error);
  }
}

export async function closeEventBus(): Promise<void> {
  try {
    if (channel) {
      await channel.close();
    }
    if (connection) {
      await (connection as any).close(); // Type assertion for amqplib compatibility
    }
    logger.info('Event bus connection closed');
  } catch (error) {
    logger.error('Error closing event bus connection:', error);
  }
}

function generateEventId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
