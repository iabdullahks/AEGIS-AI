/**
 * Event Subscriber Utility for Reporting Service
 * Subscribes to all domain events from all microservices for activity logging and metrics
 */

import * as amqp from 'amqplib/callback_api';
import { DomainEvent, EventTypes, EventCategoryMap } from '../types/events';
import { config } from '../config';
import logger from './logger';
import { EventHandlerService } from '../services/EventHandlerService';

class EventSubscriber {
  private connection: amqp.Connection | null = null;
  private channel: amqp.Channel | null = null;
  private readonly exchangeName = config.eventBus.exchange;
  private readonly queueName = 'reporting-service-events';
  private isConnected = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 10;
  private readonly reconnectDelay = 5000; // 5 seconds
  private eventHandlerService: EventHandlerService;

  constructor() {
    this.eventHandlerService = new EventHandlerService();
  }

  /**
   * Initialize connection to RabbitMQ and set up subscriptions
   */
  async connect(): Promise<void> {
    if (!config.eventBus.url) {
      logger.info('RabbitMQ URL not configured, skipping event subscription');
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        logger.info(`Connecting to RabbitMQ for event subscription at ${config.eventBus.url}`);
        
        amqp.connect(config.eventBus.url, (err, connection) => {
          if (err) {
            logger.error('Failed to connect to RabbitMQ for subscription', err);
            this.isConnected = false;
            this.reconnect();
            reject(err);
            return;
          }

          this.connection = connection;

          connection.createChannel((err, channel) => {
            if (err) {
              logger.error('Failed to create channel for subscription', err);
              this.isConnected = false;
              reject(err);
              return;
            }

            this.channel = channel;

            // Declare exchange
            channel.assertExchange(this.exchangeName, 'topic', { durable: true }, (err) => {
              if (err) {
                logger.error('Failed to assert exchange for subscription', err);
                this.isConnected = false;
                reject(err);
                return;
              }

              // Declare queue
              channel.assertQueue(this.queueName, { durable: true }, (err, q) => {
                if (err) {
                  logger.error('Failed to assert queue for subscription', err);
                  this.isConnected = false;
                  reject(err);
                  return;
                }

                // Bind queue to all event types (subscribe to everything)
                const eventTypes = Object.values(EventTypes);
                const bindingsPromises = eventTypes.map(eventType => 
                  this.bindQueue(eventType)
                );

                Promise.all(bindingsPromises)
                  .then(() => {
                    // Start consuming messages
                    channel.consume(q.queue, (msg) => {
                      if (msg) {
                        this.handleMessage(msg);
                      }
                    }, { noAck: false });

                    this.isConnected = true;
                    this.reconnectAttempts = 0;

                    logger.info(`Successfully connected to RabbitMQ for event subscription. Subscribed to ${eventTypes.length} event types.`);

                    // Handle connection errors
                    connection.on('error', (err) => {
                      logger.error('RabbitMQ subscription connection error', err);
                      this.isConnected = false;
                    });

                    connection.on('close', () => {
                      logger.warn('RabbitMQ subscription connection closed');
                      this.isConnected = false;
                      this.reconnect();
                    });

                    resolve();
                  })
                  .catch((bindErr) => {
                    logger.error('Failed to bind queue to events', bindErr);
                    this.isConnected = false;
                    reject(bindErr);
                  });
              });
            });
          });
        });
      } catch (error) {
        logger.error('Failed to connect to RabbitMQ for subscription', error);
        this.isConnected = false;
        this.reconnect();
        reject(error);
      }
    });
  }

  /**
   * Bind queue to a specific event type
   */
  private bindQueue(eventType: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.channel) {
        reject(new Error('Channel not available'));
        return;
      }

      this.channel.bindQueue(this.queueName, this.exchangeName, eventType, {}, (err) => {
        if (err) {
          logger.error(`Failed to bind queue to event type: ${eventType}`, err);
          reject(err);
        } else {
          logger.debug(`Bound queue to event type: ${eventType}`);
          resolve();
        }
      });
    });
  }

  /**
   * Handle incoming messages
   */
  private async handleMessage(msg: amqp.Message): Promise<void> {
    try {
      const content = msg.content.toString();
      const event: DomainEvent = JSON.parse(content);

      logger.info(`Received event: ${event.type}`, {
        eventId: event.id,
        correlationId: event.correlationId,
        source: event.source,
      });

      // Process the event for activity logging and metrics
      await this.processEvent(event);

      // Acknowledge message
      if (this.channel) {
        this.channel.ack(msg);
      }
    } catch (error) {
      logger.error('Error handling message', error);
      
      // Reject message and requeue for retry (with limit)
      if (this.channel) {
        const retryCount = (msg.properties.headers?.['x-retry-count'] || 0) + 1;
        const maxRetries = 3;

        if (retryCount <= maxRetries) {
          // Requeue with retry count
          msg.properties.headers = msg.properties.headers || {};
          msg.properties.headers['x-retry-count'] = retryCount;
          this.channel.nack(msg, false, true);
        } else {
          // Max retries reached, send to dead letter queue
          logger.error(`Max retries reached for message, sending to DLQ`, {
            messageId: msg.properties.messageId,
            retryCount,
          });
          this.channel.nack(msg, false, false);
        }
      }
    }
  }

  /**
   * Process event for activity logging and metrics
   */
  private async processEvent(event: DomainEvent): Promise<void> {
    try {
      // Store event for activity logging
      await this.eventHandlerService.storeActivityLog(event);

      // Update metrics based on event
      await this.eventHandlerService.updateMetrics(event);

      // Invalidate cached dashboard data if needed
      await this.eventHandlerService.invalidateDashboardCache(event);

      logger.debug(`Successfully processed event: ${event.type}`, {
        eventId: event.id,
        category: EventCategoryMap[event.type],
      });
    } catch (error) {
      logger.error(`Error processing event: ${event.type}`, error);
      throw error;
    }
  }

  /**
   * Attempt to reconnect to RabbitMQ
   */
  private async reconnect(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached for subscription, giving up');
      return;
    }

    this.reconnectAttempts++;
    logger.info(`Attempting to reconnect subscription to RabbitMQ (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    setTimeout(async () => {
      try {
        await this.connect();
      } catch (error) {
        logger.error('Subscription reconnection attempt failed', error);
      }
    }, this.reconnectDelay);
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
                logger.info('Closed RabbitMQ subscription connection');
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
            logger.info('Closed RabbitMQ subscription connection');
            resolve();
          });
        } else {
          resolve();
        }
      } catch (error) {
        logger.error('Error closing RabbitMQ subscription connection', error);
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

  /**
   * Get subscription statistics
   */
  getSubscriptionStats() {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      subscribedEventTypes: Object.values(EventTypes).length,
      queueName: this.queueName,
      exchangeName: this.exchangeName,
    };
  }
}

// Export singleton instance
export const eventSubscriber = new EventSubscriber();