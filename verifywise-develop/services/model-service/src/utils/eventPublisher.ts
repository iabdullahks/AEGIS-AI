import * as amqp from 'amqplib';
import { config } from '../config';
import { logger } from './logger';
import { v4 as uuidv4 } from 'uuid';
import { getTraceContext } from './tracing';
import { trackEventPublished } from './metrics';

class EventPublisher {
  private connection: any = null;
  private channel: any = null;
  private readonly exchangeName = 'verifywise.events';

  async connect(): Promise<void> {
    try {
      const url = `amqp://${config.eventBus.user}:${config.eventBus.password}@${config.eventBus.host}:${config.eventBus.port}${config.eventBus.vhost}`;
      
      this.connection = await amqp.connect(url);
      this.channel = await this.connection.createChannel();
      
      await this.channel.assertExchange(this.exchangeName, 'topic', {
        durable: true,
      });
      
      logger.info('Event publisher connected to RabbitMQ');
    } catch (error) {
      logger.error('Failed to connect event publisher:', error);
      throw error;
    }
  }

  async publish(eventType: string, data: any, metadata?: any): Promise<void> {
    if (!this.channel) {
      await this.connect();
    }

    try {
      // Get trace context for correlation
      const traceContext = getTraceContext();
      const correlationId = traceContext?.correlationId || metadata?.correlationId || uuidv4();

      const event = {
        id: uuidv4(),
        type: eventType,
        source: 'model-service',
        timestamp: new Date().toISOString(),
        correlationId,
        payload: data,
        metadata: {
          version: '1.0',
          retryCount: 0,
          spanId: traceContext?.spanId,
          traceId: traceContext?.traceId,
          ...metadata,
        },
      };

      const message = Buffer.from(JSON.stringify(event));
      
      this.channel!.publish(
        this.exchangeName,
        eventType,
        message,
        { persistent: true }
      );

      logger.info(`Event published: ${eventType}`, { 
        eventId: event.id, 
        correlationId: event.correlationId 
      });

      // Track metrics
      trackEventPublished(eventType);
    } catch (error) {
      logger.error(`Failed to publish event ${eventType}:`, error);
      throw error;
    }
  }

  async close(): Promise<void> {
    try {
      if (this.channel) {
        await this.channel.close();
      }
      if (this.connection) {
        await this.connection.close();
      }
      logger.info('Event publisher disconnected');
    } catch (error) {
      logger.error('Error closing event publisher:', error);
    }
  }
}

export const eventPublisher = new EventPublisher();
