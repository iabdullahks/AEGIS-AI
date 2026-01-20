/**
 * Event Publisher Utility for Project Service
 * Publishes domain events to RabbitMQ event bus
 */

import * as amqp from 'amqplib/callback_api';
import { v4 as uuidv4 } from 'uuid';
import { DomainEvent, EventMetadata } from '../types/events';
import { config } from '../config';
import logger from './logger';
import { trackEventPublished } from './metrics';
import { getTraceContext } from './tracing';

class EventPublisher {
  private connection: amqp.Connection | null = null;
  private channel: amqp.Channel | null = null;
  private readonly exchangeName = 'project.events';
  private readonly exchangeType = 'topic';
  private isConnected = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 10;
  private readonly reconnectDelay = 5000; // 5 seconds

  /**
   * Initialize connection to RabbitMQ
   */
  async connect(): Promise<void> {
    if (!config.rabbitmq.url) {
      logger.info('RabbitMQ URL not configured, skipping connection');
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        logger.info(`Connecting to RabbitMQ at ${config.rabbitmq.url}`);
        
        amqp.connect(config.rabbitmq.url, (err, connection) => {
          if (err) {
            logger.error('Failed to connect to RabbitMQ', err);
            this.isConnected = false;
            this.reconnect();
            reject(err);
            return;
          }

          this.connection = connection;

          connection.createChannel((err, channel) => {
            if (err) {
              logger.error('Failed to create channel', err);
              this.isConnected = false;
              reject(err);
              return;
            }

            this.channel = channel;

            // Declare exchange for project events
            channel.assertExchange(this.exchangeName, this.exchangeType, { durable: true }, (err) => {
              if (err) {
                logger.error('Failed to assert exchange', err);
                this.isConnected = false;
                reject(err);
                return;
              }

              this.isConnected = true;
              this.reconnectAttempts = 0;

              logger.info('Successfully connected to RabbitMQ event bus');

              // Handle connection errors
              connection.on('error', (err) => {
                logger.error('RabbitMQ connection error', err);
                this.isConnected = false;
              });

              connection.on('close', () => {
                logger.warn('RabbitMQ connection closed');
                this.isConnected = false;
                this.reconnect();
              });

              resolve();
            });
          });
        });
      } catch (error) {
        logger.error('Failed to connect to RabbitMQ', error);
        this.isConnected = false;
        this.reconnect();
        reject(error);
      }
    });
  }

  /**
   * Attempt to reconnect to RabbitMQ
   */
  private async reconnect(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached, giving up');
      return;
    }

    this.reconnectAttempts++;
    logger.info(`Attempting to reconnect to RabbitMQ (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    setTimeout(async () => {
      try {
        await this.connect();
      } catch (error) {
        logger.error('Reconnection attempt failed', error);
      }
    }, this.reconnectDelay);
  }

  /**
   * Publish a domain event to the event bus
   */
  async publish<T = any>(
    eventType: string,
    payload: T,
    metadata?: Partial<EventMetadata>
  ): Promise<void> {
    if (!config.rabbitmq.url) {
      logger.debug(`RabbitMQ not configured, skipping event: ${eventType}`);
      return;
    }

    if (!this.isConnected || !this.channel) {
      logger.warn(`Cannot publish event ${eventType}: not connected to event bus`);
      // Store event for retry or dead letter queue
      return;
    }

    try {
      // Get trace context for correlation
      const traceContext = getTraceContext();
      
      const event: DomainEvent<T> = {
        id: uuidv4(),
        type: eventType,
        source: 'project-service',
        timestamp: new Date(),
        correlationId: traceContext?.correlationId || uuidv4(),
        payload,
        metadata: {
          version: '1.0',
          retryCount: 0,
          spanId: traceContext?.spanId,
          traceId: traceContext?.traceId,
          ...metadata,
        },
      };

      const routingKey = eventType; // Use event type as routing key
      const message = Buffer.from(JSON.stringify(event));

      const published = this.channel.publish(
        this.exchangeName,
        routingKey,
        message,
        {
          persistent: true,
          contentType: 'application/json',
          messageId: event.id,
          timestamp: event.timestamp.getTime(),
        }
      );

      if (published) {
        logger.info(`Published event: ${eventType}`, {
          eventId: event.id,
          correlationId: event.correlationId,
          spanId: traceContext?.spanId,
        });
        
        // Track metrics
        trackEventPublished(eventType);
      } else {
        logger.warn(`Failed to publish event: ${eventType} (buffer full)`);
      }
    } catch (error) {
      logger.error(`Error publishing event: ${eventType}`, error);
      throw error;
    }
  }

  /**
   * Close connection to RabbitMQ
   */
  async close(): Promise<void> {
    return new Promise((resolve) => {
      try {
        if (this.channel) {
          this.channel.close(() => {
            this.channel = null;
            if (this.connection) {
              this.connection.close(() => {
                this.connection = null;
                this.isConnected = false;
                logger.info('Closed RabbitMQ connection');
                resolve();
              });
            } else {
              resolve();
            }
          });
        } else if (this.connection) {
          this.connection.close(() => {
            this.connection = null;
            this.isConnected = false;
            logger.info('Closed RabbitMQ connection');
            resolve();
          });
        } else {
          resolve();
        }
      } catch (error) {
        logger.error('Error closing RabbitMQ connection', error);
        resolve();
      }
    });
  }

  /**
   * Check if connected to event bus
   */
  isEventBusConnected(): boolean {
    return this.isConnected;
  }
}

// Export singleton instance
export const eventPublisher = new EventPublisher();