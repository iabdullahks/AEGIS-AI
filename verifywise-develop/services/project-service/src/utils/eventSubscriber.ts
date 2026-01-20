/**
 * Event Subscriber Utility for Project Service
 * Subscribes to domain events from RabbitMQ event bus
 */

import * as amqp from 'amqplib/callback_api';
import { DomainEvent, EventTypes, UserDeletedPayload, RiskIdentifiedPayload } from '../types/events';
import { config } from '../config';
import logger from './logger';
import { trackEventConsumed } from './metrics';
import { EventHandlerService } from '../services/EventHandlerService';

class EventSubscriber {
  private connection: amqp.Connection | null = null;
  private channel: amqp.Channel | null = null;
  private readonly exchangeName = config.rabbitmq.exchange;
  private readonly queueName = 'project-service-events';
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
    if (!config.rabbitmq.url) {
      logger.info('RabbitMQ URL not configured, skipping event subscription');
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        logger.info(`Connecting to RabbitMQ for event subscription at ${config.rabbitmq.url}`);
        
        amqp.connect(config.rabbitmq.url, (err, connection) => {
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

                // Bind queue to events we want to consume
                const bindingsPromises = [
                  this.bindQueue(EventTypes.USER_DELETED),
                  this.bindQueue(EventTypes.RISK_IDENTIFIED),
                ];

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

                    logger.info('Successfully connected to RabbitMQ for event subscription');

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
          logger.info(`Bound queue to event type: ${eventType}`);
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
      });

      // Track metrics
      trackEventConsumed(event.type);

      // Route event to appropriate handler
      switch (event.type) {
        case EventTypes.USER_DELETED:
          await this.handleUserDeleted(event as DomainEvent<UserDeletedPayload>);
          break;
        case EventTypes.RISK_IDENTIFIED:
          await this.handleRiskIdentified(event as DomainEvent<RiskIdentifiedPayload>);
          break;
        default:
          logger.warn(`Unhandled event type: ${event.type}`);
      }

      // Acknowledge message
      if (this.channel) {
        this.channel.ack(msg);
      }
    } catch (error) {
      logger.error('Error handling message', error);
      
      // Reject message and requeue for retry
      if (this.channel) {
        this.channel.nack(msg, false, true);
      }
    }
  }

  /**
   * Handle user deleted event
   */
  private async handleUserDeleted(event: DomainEvent<UserDeletedPayload>): Promise<void> {
    try {
      logger.info(`Handling user deleted event for user: ${event.payload.userId}`);
      await this.eventHandlerService.handleUserDeleted(event.payload);
      logger.info(`Successfully handled user deleted event for user: ${event.payload.userId}`);
    } catch (error) {
      logger.error(`Error handling user deleted event for user: ${event.payload.userId}`, error);
      throw error;
    }
  }

  /**
   * Handle risk identified event
   */
  private async handleRiskIdentified(event: DomainEvent<RiskIdentifiedPayload>): Promise<void> {
    try {
      logger.info(`Handling risk identified event: ${event.payload.riskId}`, {
        projectId: event.payload.projectId,
        severity: event.payload.severity,
      });
      await this.eventHandlerService.handleRiskIdentified(event.payload);
      logger.info(`Successfully handled risk identified event: ${event.payload.riskId}`);
    } catch (error) {
      logger.error(`Error handling risk identified event: ${event.payload.riskId}`, error);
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
}

// Export singleton instance
export const eventSubscriber = new EventSubscriber();