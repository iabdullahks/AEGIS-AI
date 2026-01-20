"""
Event Publisher Utility for Evaluation Service
Publishes domain events to RabbitMQ event bus
"""

import os
import json
import uuid
import asyncio
from datetime import datetime
from typing import Any, Dict, Optional
import pika
from pika.adapters.asyncio_connection import AsyncioConnection
from pika.channel import Channel
from utils.structured_logging import get_logger

logger = get_logger(__name__)


class EventPublisher:
    """Event publisher for publishing domain events to RabbitMQ"""
    
    def __init__(self):
        self.connection: Optional[AsyncioConnection] = None
        self.channel: Optional[Channel] = None
        self.exchange_name = 'evaluation.events'
        self.exchange_type = 'topic'
        self.is_connected = False
        self.reconnect_attempts = 0
        self.max_reconnect_attempts = 10
        self.reconnect_delay = 5  # seconds
        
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
            logger.info(f'Connecting to RabbitMQ at {self.rabbitmq_url}')
            
            # Parse RabbitMQ URL
            parameters = pika.URLParameters(self.rabbitmq_url)
            
            # Create synchronous connection for simplicity
            connection = pika.BlockingConnection(parameters)
            self.channel = connection.channel()
            
            # Declare exchange for evaluation events
            self.channel.exchange_declare(
                exchange=self.exchange_name,
                exchange_type=self.exchange_type,
                durable=True
            )
            
            self.is_connected = True
            self.reconnect_attempts = 0
            
            logger.info('Successfully connected to RabbitMQ event bus')
            
        except Exception as error:
            logger.error(f'Failed to connect to RabbitMQ: {error}')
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
    
    async def publish(
        self,
        event_type: str,
        payload: Dict[str, Any],
        metadata: Optional[Dict[str, Any]] = None
    ) -> None:
        """
        Publish a domain event to the event bus
        
        Args:
            event_type: Type of event (e.g., 'evaluation.started')
            payload: Event payload data
            metadata: Optional metadata (userId, tenantId, etc.)
        """
        if not self.enabled:
            logger.debug(f'Event bus disabled, skipping event: {event_type}')
            return
        
        if not self.is_connected or not self.channel:
            logger.warning(f'Cannot publish event {event_type}: not connected to event bus')
            return
        
        try:
            # Build domain event
            event = {
                'id': str(uuid.uuid4()),
                'type': event_type,
                'source': self.service_name,
                'timestamp': datetime.utcnow().isoformat(),
                'correlationId': self._get_correlation_id(),
                'payload': payload,
                'metadata': {
                    'version': '1.0',
                    'retryCount': 0,
                    **(metadata or {})
                }
            }
            
            # Use event type as routing key
            routing_key = event_type
            message = json.dumps(event)
            
            # Publish to exchange
            self.channel.basic_publish(
                exchange=self.exchange_name,
                routing_key=routing_key,
                body=message,
                properties=pika.BasicProperties(
                    delivery_mode=2,  # Persistent
                    content_type='application/json',
                    message_id=event['id'],
                    timestamp=int(datetime.utcnow().timestamp())
                )
            )
            
            logger.info(
                f'Published event: {event_type}',
                extra={
                    'eventId': event['id'],
                    'correlationId': event['correlationId']
                }
            )
            
        except Exception as error:
            logger.error(f'Error publishing event: {event_type}', exc_info=error)
            raise
    
    def _get_correlation_id(self) -> str:
        """
        Get correlation ID from current context
        For now, generate a new one if not available
        """
        # In a real implementation, this would extract from request context
        # For now, generate a new UUID
        return str(uuid.uuid4())
    
    async def close(self) -> None:
        """Close connection to RabbitMQ"""
        try:
            if self.channel:
                self.channel.close()
                self.channel = None
            
            if self.connection:
                self.connection.close()
                self.connection = None
            
            self.is_connected = False
            logger.info('Closed RabbitMQ connection')
            
        except Exception as error:
            logger.error(f'Error closing RabbitMQ connection: {error}')
    
    def is_event_bus_connected(self) -> bool:
        """Check if connected to event bus"""
        return self.is_connected


# Export singleton instance
event_publisher = EventPublisher()
