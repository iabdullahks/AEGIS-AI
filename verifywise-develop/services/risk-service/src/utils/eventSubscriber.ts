import * as amqp from 'amqplib';
import { config } from '../config';
import logger from './logger';
import { eventHandlerService, DomainEvent } from '../services/EventHandlerService';
import { trackEventConsumed, setEventBusConnectionStatus } from './metrics';

/**
 * Event Subscriber
 * Subscribes to domain events from the event bus (RabbitMQ)
 * and routes them to appropriate handlers
 */
class EventSubscriber {
  private connection: amqp.Connection | null = null;
  private channel: amqp.Channel | null = null;
  private readonly exchangeName = 'verifywise.events';
  private readonly queueName = 'risk-service.events';
  private isConnected = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 10;
  private readonly reconnectDelay = 5000; // 5 seconds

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

      // Set prefetch to process one message at a time
      await this.channel.prefetch(1);

      // Declare the main exchange
      await this.channel.assertExchange(this.exchangeName, 'topic', {
        durable: true,
      });

      // Declare the queue for this service
      await this.channel.assertQueue(this.queueName, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': `${this.exchangeName}.dlx`,
          'x-dead-letter-routing-key': 'risk-service.dead',
        },
      });

      // Set up dead letter exchange and queue
      await this.setupDeadLetterQueue();

      this.isConnected = true;
      this.reconnectAttempts = 0;
      setEventBusConnectionStatus(true);

      // Handle connection errors
      this.connection.on('error', (err: Error) => {
        logger.error('RabbitMQ connection error', { error: err });
        this.handleDisconnect();
      });

      this.connection.on('close', () => {
        logger.warn('RabbitMQ connection closed');
        this.handleDisconnect();
      });

      logger.info('Event subscriber connected to RabbitMQ');
    } catch (error) {
      logger.error('Failed to connect event subscriber', { error });
      await this.handleReconnect();
    }
  }

  /**
   * Set up dead letter queue for failed messages
   */
  private async setupDeadLetterQueue(): Promise<void> {
    if (!this.channel) return;

    const dlxExchange = `${this.exchangeName}.dlx`;
    const dlqQueue = `${this.queueName}.dlq`;

    await this.channel.assertExchange(dlxExchange, 'topic', { durable: true });
    await this.channel.assertQueue(dlqQueue, { durable: true });
    await this.channel.bindQueue(dlqQueue, dlxExchange, 'risk-service.dead');

    logger.info('Dead letter queue configured', { dlqQueue });
  }

  /**
   * Handle disconnection from RabbitMQ
   */
  private handleDisconnect(): void {
    this.isConnected = false;
    setEventBusConnectionStatus(false);
    this.channel = null;
    this.connection = null;
    this.handleReconnect();
  }

  /**
   * Attempt to reconnect to RabbitMQ
   */
  private async handleReconnect(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached, giving up');
      return;
    }

    this.reconnectAttempts++;
    logger.info('Attempting to reconnect to RabbitMQ', {
      attempt: this.reconnectAttempts,
      maxAttempts: this.maxReconnectAttempts,
    });

    await new Promise((resolve) => setTimeout(resolve, this.reconnectDelay));

    try {
      await this.connect();
      await this.subscribe();
    } catch (error) {
      logger.error('Reconnection attempt failed', { error });
    }
  }

  /**
   * Subscribe to relevant events
   * Risk Service subscribes to:
   * - project.created: Assess project risks
   * - model.registered: Assess model risks
   * - assessment.completed: Identify compliance risks
   */
  async subscribe(): Promise<void> {
    if (!this.channel) {
      await this.connect();
    }

    if (!this.channel) {
      throw new Error('Channel not initialized');
    }

    // Event patterns to subscribe to
    const eventPatterns = [
      'project.created',       // From Project Service - assess project risks
      'model.registered',      // From Model Service - assess model risks
      'assessment.completed',  // From Project Service - identify compliance risks
    ];

    // Bind queue to each event pattern
    for (const pattern of eventPatterns) {
      await this.channel.bindQueue(this.queueName, this.exchangeName, pattern);
      logger.info('Subscribed to event pattern', { pattern });
    }

    // Start consuming messages
    await this.channel.consume(
      this.queueName,
      async (msg: amqp.ConsumeMessage | null) => {
        if (msg) {
          await this.processMessage(msg);
        }
      },
      { noAck: false }
    );

    logger.info('Event subscriber started consuming messages', {
      queue: this.queueName,
      patterns: eventPatterns,
    });
  }

  /**
   * Process incoming message
   */
  private async processMessage(msg: amqp.ConsumeMessage): Promise<void> {
    const startTime = Date.now();
    let event: DomainEvent | null = null;

    try {
      // Parse the message
      const content = msg.content.toString();
      event = JSON.parse(content) as DomainEvent;

      logger.info('Received event', {
        eventId: event.id,
        type: event.type,
        source: event.source,
        timestamp: event.timestamp,
      });

      // Handle the event
      await eventHandlerService.handleEvent(event);

      // Track metrics
      trackEventConsumed(event.type);

      // Acknowledge successful processing
      this.channel?.ack(msg);

      const processingTime = Date.now() - startTime;
      logger.info('Event processed successfully', {
        eventId: event.id,
        type: event.type,
        processingTimeMs: processingTime,
      });
    } catch (error) {
      const processingTime = Date.now() - startTime;

      logger.error('Error processing event', {
        error,
        eventId: event?.id,
        type: event?.type,
        processingTimeMs: processingTime,
      });

      // Check retry count from message headers
      const retryCount = this.getRetryCount(msg);
      const maxRetries = 3;

      if (retryCount < maxRetries) {
        // Requeue with incremented retry count
        logger.warn('Requeuing message for retry', {
          eventId: event?.id,
          retryCount: retryCount + 1,
          maxRetries,
        });

        // Negative acknowledge and requeue
        this.channel?.nack(msg, false, true);
      } else {
        // Max retries exceeded, send to dead letter queue
        logger.error('Max retries exceeded, sending to dead letter queue', {
          eventId: event?.id,
          retryCount,
        });

        // Negative acknowledge without requeue (goes to DLQ)
        this.channel?.nack(msg, false, false);
      }
    }
  }

  /**
   * Get retry count from message headers
   */
  private getRetryCount(msg: amqp.ConsumeMessage): number {
    const headers = msg.properties.headers || {};
    const xDeath = headers['x-death'];

    if (Array.isArray(xDeath) && xDeath.length > 0) {
      return xDeath.reduce(
        (count: number, death: any) => count + (death.count || 0),
        0
      );
    }

    return 0;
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
      logger.info('Event subscriber connection closed');
    } catch (error) {
      logger.error('Error closing event subscriber', { error });
    }
  }
}

export const eventSubscriber = new EventSubscriber();
export default eventSubscriber;
