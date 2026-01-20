"""
Event Subscriber Utility for Evaluation Service
Subscribes to domain events from RabbitMQ event bus and triggers automatic evaluations
"""

import os
import json
import asyncio
from typing import Any, Dict, Callable, Optional
import pika
from pika.adapters.asyncio_connection import AsyncioConnection
from pika.channel import Channel
from pika.spec import Basic, BasicProperties
from utils.structured_logging import get_logger

logger = get_logger(__name__)


class EventSubscriber:
    """Event subscriber for consuming domain events from RabbitMQ"""
    
    def __init__(self):
        self.connection: Optional[AsyncioConnection] = None
        self.channel: Optional[Channel] = None
        self.consumer_tag: Optional[str] = None
        self.queue_name = 'evaluation-service-queue'
        self.exchange_name = 'model.events'
        self.exchange_type = 'topic'
        self.is_connected = False
        self.reconnect_attempts = 0
        self.max_reconnect_attempts = 10
        self.reconnect_delay = 5  # seconds
        self.event_handlers: Dict[str, Callable] = {}
        
        # Get configuration from environment
        self.rabbitmq_url = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
        self.service_name = os.getenv('SERVICE_NAME', 'evaluation-service')
        self.enabled = os.getenv('EVENT_BUS_ENABLED', 'true').lower() == 'true'
    
    async def connect(self) -> None:
        """Initialize connection to RabbitMQ"""
        if not self.enabled:
            logger.info('Event bus is disabled, skipping connection')
            return
        
        try:
            logger.info(f'Connecting to RabbitMQ for event subscriptions at {self.rabbitmq_url}')
            
            # Parse RabbitMQ URL
            parameters = pika.URLParameters(self.rabbitmq_url)
            
            # Create synchronous connection for simplicity
            connection = pika.BlockingConnection(parameters)
            self.channel = connection.channel()
            
            # Declare exchange for model events
            self.channel.exchange_declare(
                exchange=self.exchange_name,
                exchange_type=self.exchange_type,
                durable=True
            )
            
            # Declare queue for evaluation service
            self.channel.queue_declare(
                queue=self.queue_name,
                durable=True,
                exclusive=False,
                auto_delete=False
            )
            
            # Set QoS to process one message at a time
            self.channel.basic_qos(prefetch_count=1)
            
            self.is_connected = True
            self.reconnect_attempts = 0
            
            logger.info('Successfully connected to RabbitMQ event bus for subscriptions')
            
        except Exception as error:
            logger.error(f'Failed to connect to RabbitMQ for subscriptions: {error}')
            self.is_connected = False
            await self._reconnect()
    
    async def _reconnect(self) -> None:
        """Attempt to reconnect to RabbitMQ"""
        if self.reconnect_attempts >= self.max_reconnect_attempts:
            logger.error('Max reconnection attempts reached, giving up')
            return
        
        self.reconnect_attempts += 1
        logger.info(
            f'Attempting to reconnect to RabbitMQ '
            f'(attempt {self.reconnect_attempts}/{self.max_reconnect_attempts})'
        )
        
        await asyncio.sleep(self.reconnect_delay)
        
        try:
            await self.connect()
        except Exception as error:
            logger.error(f'Reconnection attempt failed: {error}')
    
    def subscribe(self, event_type: str, handler: Callable[[Dict[str, Any]], None]) -> None:
        """
        Subscribe to a specific event type
        
        Args:
            event_type: Type of event to subscribe to (e.g., 'model.registered')
            handler: Async function to handle the event
        """
        if not self.enabled:
            logger.debug(f'Event bus disabled, skipping subscription to: {event_type}')
            return
        
        if not self.is_connected or not self.channel:
            logger.warning(f'Cannot subscribe to event {event_type}: not connected to event bus')
            return
        
        try:
            # Bind queue to exchange with routing key
            self.channel.queue_bind(
                queue=self.queue_name,
                exchange=self.exchange_name,
                routing_key=event_type
            )
            
            # Store handler for this event type
            self.event_handlers[event_type] = handler
            
            logger.info(f'Subscribed to event: {event_type}')
            
        except Exception as error:
            logger.error(f'Error subscribing to event {event_type}: {error}')
            raise
    
    async def start_consuming(self) -> None:
        """Start consuming messages from the queue"""
        if not self.enabled:
            logger.info('Event bus disabled, not starting consumer')
            return
        
        if not self.is_connected or not self.channel:
            logger.warning('Cannot start consuming: not connected to event bus')
            return
        
        try:
            logger.info(f'Starting to consume events from queue: {self.queue_name}')
            
            # Set up consumer callback
            def on_message(ch: Channel, method: Basic.Deliver, properties: BasicProperties, body: bytes):
                """Callback for processing incoming messages"""
                try:
                    # Parse event
                    event = json.loads(body.decode('utf-8'))
                    event_type = event.get('type')
                    
                    logger.info(
                        f'Received event: {event_type}',
                        extra={
                            'eventId': event.get('id'),
                            'source': event.get('source'),
                            'correlationId': event.get('correlationId')
                        }
                    )
                    
                    # Find and execute handler
                    handler = self.event_handlers.get(event_type)
                    if handler:
                        # Run handler in event loop
                        asyncio.create_task(self._handle_event(handler, event, ch, method))
                    else:
                        logger.warning(f'No handler registered for event type: {event_type}')
                        ch.basic_ack(delivery_tag=method.delivery_tag)
                    
                except json.JSONDecodeError as error:
                    logger.error(f'Failed to parse event JSON: {error}')
                    ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)
                except Exception as error:
                    logger.error(f'Error processing event: {error}', exc_info=True)
                    ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)
            
            # Start consuming
            self.consumer_tag = self.channel.basic_consume(
                queue=self.queue_name,
                on_message_callback=on_message,
                auto_ack=False
            )
            
            logger.info('Event consumer started successfully')
            
        except Exception as error:
            logger.error(f'Error starting consumer: {error}')
            raise
    
    async def _handle_event(
        self,
        handler: Callable,
        event: Dict[str, Any],
        channel: Channel,
        method: Basic.Deliver
    ) -> None:
        """
        Handle an event with the registered handler
        
        Args:
            handler: The handler function to execute
            event: The event data
            channel: The RabbitMQ channel
            method: The delivery method (for acking)
        """
        try:
            # Execute handler
            await handler(event)
            
            # Acknowledge message
            channel.basic_ack(delivery_tag=method.delivery_tag)
            
            logger.info(
                f'Successfully processed event: {event.get("type")}',
                extra={'eventId': event.get('id')}
            )
            
        except Exception as error:
            logger.error(
                f'Error handling event {event.get("type")}: {error}',
                exc_info=True,
                extra={'eventId': event.get('id')}
            )
            
            # Negative acknowledge - don't requeue to avoid infinite loops
            channel.basic_nack(delivery_tag=method.delivery_tag, requeue=False)
    
    async def stop_consuming(self) -> None:
        """Stop consuming messages"""
        try:
            if self.channel and self.consumer_tag:
                self.channel.basic_cancel(self.consumer_tag)
                self.consumer_tag = None
                logger.info('Stopped consuming events')
        except Exception as error:
            logger.error(f'Error stopping consumer: {error}')
    
    async def close(self) -> None:
        """Close connection to RabbitMQ"""
        try:
            await self.stop_consuming()
            
            if self.channel:
                self.channel.close()
                self.channel = None
            
            if self.connection:
                self.connection.close()
                self.connection = None
            
            self.is_connected = False
            logger.info('Closed RabbitMQ subscription connection')
            
        except Exception as error:
            logger.error(f'Error closing RabbitMQ subscription connection: {error}')
    
    def is_event_bus_connected(self) -> bool:
        """Check if connected to event bus"""
        return self.is_connected


# Export singleton instance
event_subscriber = EventSubscriber()
