import * as amqp from 'amqplib';
import { config } from '../config';
import logger from './logger';
import { v4 as uuidv4 } from 'uuid';
import { trackEventPublished, setEventBusConnectionStatus } from './metrics';
import { addTraceHeaders } from './tracing';

/**
 * Event Publisher
 * Publishes domain events to the event bus (RabbitMQ)
 */
class EventPublisher {
  private connection: amqp.Connection | null = null;
  private channel: amqp.Channel | null = null;
  private readonly exchangeName = 'verifywise.events';
  private isConnected = false;

  /**
   * Connect to RabbitMQ event bus
   */
  async connect(): Promise<void> {
    try {
      const { host, port, user, password, vhost } = config.eventBus;
      const url = `amqp://${user}:${password}@${host}:${port}${vhost}`;

      logger.info('Connecting to RabbitMQ event bus', { host, port });

      this.connection = await amqp.connect(url);
      this.channel = await this.connection.createChannel();

      // Declare the main exchange
      await this.channel.assertExchange(this.exchangeName, 'topic', {
        durable: true,
      });

      this.isConnected = true;
      setEventBusConnectionStatus(true);

      // Handle connection errors
      this.connection.on('error', (err: Error) => {
        logger.error('RabbitMQ connection error', { error: err });
        this.isConnected = false;
        setEventBusConnectionStatus(false);
      });

      this.connection.on('close', () => {
        logger.warn('RabbitMQ connection closed');
        this.isConnected = false;
        setEventBusConnectionStatus(false);
      });

      logger.info('Event publisher connected to RabbitMQ');
    } catch (error) {
      logger.error('Failed to connect event publisher', { error });
      throw error;
    }
  }

  /**
   * Publish an event to the event bus
   */
  async publish(
    eventType: string,
    payload: any,
    metadata?: Record<string, any>
  ): Promise<void> {
    if (!this.channel || !this.isConnected) {
      await this.connect();
    }

    try {
      const correlationId = metadata?.correlationId || uuidv4();

      // Add trace headers to metadata
      const traceHeaders = addTraceHeaders();

      const event = {
        id: uuidv4(),
        type: eventType,
        source: 'risk-service',
        timestamp: new Date().toISOString(),
        correlationId,
        payload,
        metadata: {
          version: '1.0',
          retryCount: 0,
          ...traceHeaders,
          ...metadata,
        },
      };

      const message = Buffer.from(JSON.stringify(event));

      this.channel!.publish(this.exchangeName, eventType, message, {
        persistent: true,
      });

      // Track metrics
      trackEventPublished(eventType);

      logger.info(`Event published: ${eventType}`, {
        eventId: event.id,
        correlationId: event.correlationId,
      });
    } catch (error) {
      logger.error(`Failed to publish event ${eventType}:`, error);
      throw error;
    }
  }

  /**
   * Check if connected to event bus
   */
  isEventBusConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Close connection to RabbitMQ
   */
  async close(): Promise<void> {
    try {
      if (this.channel) {
        await this.channel.close();
        this.channel = null;
      }

      if (this.connection) {
        await this.connection.close();
        this.connection = null;
      }

      this.isConnected = false;
      setEventBusConnectionStatus(false);
      logger.info('Event publisher disconnected');
    } catch (error) {
      logger.error('Error closing event publisher:', error);
    }
  }
}

export const eventPublisher = new EventPublisher();
export default eventPublisher;
