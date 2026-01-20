#!/usr/bin/env python3
"""
Test script for event subscriptions in Evaluation Service
Tests that the service can subscribe to and handle model events
"""

import os
import sys
import json
import asyncio
import pika
from datetime import datetime

# Add src directory to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'src'))

from utils.structured_logging import setup_structured_logging, get_logger

# Setup logging
setup_structured_logging()
logger = get_logger(__name__)


def publish_test_event(event_type: str, payload: dict) -> None:
    """
    Publish a test event to RabbitMQ
    
    Args:
        event_type: Type of event to publish
        payload: Event payload
    """
    try:
        # Get RabbitMQ URL from environment
        rabbitmq_url = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
        
        # Connect to RabbitMQ
        parameters = pika.URLParameters(rabbitmq_url)
        connection = pika.BlockingConnection(parameters)
        channel = connection.channel()
        
        # Declare exchange
        exchange_name = 'model.events'
        channel.exchange_declare(
            exchange=exchange_name,
            exchange_type='topic',
            durable=True
        )
        
        # Build event
        event = {
            'id': f'test-{datetime.utcnow().timestamp()}',
            'type': event_type,
            'source': 'test-script',
            'timestamp': datetime.utcnow().isoformat(),
            'correlationId': f'test-correlation-{datetime.utcnow().timestamp()}',
            'payload': payload,
            'metadata': {
                'version': '1.0',
                'retryCount': 0,
                'test': True
            }
        }
        
        # Publish event
        channel.basic_publish(
            exchange=exchange_name,
            routing_key=event_type,
            body=json.dumps(event),
            properties=pika.BasicProperties(
                delivery_mode=2,  # Persistent
                content_type='application/json'
            )
        )
        
        logger.info(f'Published test event: {event_type}', extra={'eventId': event['id']})
        print(f'✓ Published {event_type} event')
        print(f'  Event ID: {event["id"]}')
        print(f'  Payload: {json.dumps(payload, indent=2)}')
        
        # Close connection
        connection.close()
        
    except Exception as error:
        logger.error(f'Failed to publish test event: {error}')
        print(f'✗ Failed to publish {event_type} event: {error}')
        raise


def test_model_registered_event():
    """Test publishing a model.registered event"""
    print('\n=== Testing model.registered Event ===')
    
    payload = {
        'modelId': 'test-model-123',
        'modelName': 'Test LLM Model',
        'modelType': 'llm',
        'framework': 'transformers',
        'version': '1.0.0',
        'ownerId': 'user-456',
        'projectId': 'project-789'
    }
    
    publish_test_event('model.registered', payload)


def test_model_version_created_event():
    """Test publishing a model.version_created event"""
    print('\n=== Testing model.version_created Event ===')
    
    payload = {
        'modelId': 'test-model-123',
        'versionId': 'version-456',
        'version': '2.0.0',
        'changes': 'Updated training data and hyperparameters',
        'previousVersion': '1.0.0'
    }
    
    publish_test_event('model.version_created', payload)


def check_rabbitmq_connection():
    """Check if RabbitMQ is accessible"""
    print('\n=== Checking RabbitMQ Connection ===')
    
    try:
        rabbitmq_url = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
        parameters = pika.URLParameters(rabbitmq_url)
        connection = pika.BlockingConnection(parameters)
        connection.close()
        
        print(f'✓ RabbitMQ is accessible at {rabbitmq_url}')
        return True
        
    except Exception as error:
        print(f'✗ Cannot connect to RabbitMQ: {error}')
        print(f'  Make sure RabbitMQ is running and accessible')
        return False


def check_evaluation_service_queue():
    """Check if the evaluation service queue exists"""
    print('\n=== Checking Evaluation Service Queue ===')
    
    try:
        rabbitmq_url = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
        parameters = pika.URLParameters(rabbitmq_url)
        connection = pika.BlockingConnection(parameters)
        channel = connection.channel()
        
        # Check if queue exists
        queue_name = 'evaluation-service-queue'
        result = channel.queue_declare(queue=queue_name, passive=True)
        
        print(f'✓ Queue "{queue_name}" exists')
        print(f'  Messages: {result.method.message_count}')
        print(f'  Consumers: {result.method.consumer_count}')
        
        connection.close()
        return True
        
    except pika.exceptions.ChannelClosedByBroker:
        print(f'✗ Queue "{queue_name}" does not exist')
        print(f'  The Evaluation Service needs to be started first to create the queue')
        return False
    except Exception as error:
        print(f'✗ Error checking queue: {error}')
        return False


def main():
    """Main test function"""
    print('=' * 60)
    print('Event Subscription Test for Evaluation Service')
    print('=' * 60)
    
    # Check RabbitMQ connection
    if not check_rabbitmq_connection():
        print('\n⚠ RabbitMQ is not accessible. Please start RabbitMQ first.')
        sys.exit(1)
    
    # Check if evaluation service queue exists
    queue_exists = check_evaluation_service_queue()
    if not queue_exists:
        print('\n⚠ Evaluation Service queue not found.')
        print('  Please start the Evaluation Service first.')
        print('  The service will create the queue on startup.')
        
        response = input('\nDo you want to publish test events anyway? (y/n): ')
        if response.lower() != 'y':
            sys.exit(0)
    
    # Publish test events
    try:
        test_model_registered_event()
        test_model_version_created_event()
        
        print('\n' + '=' * 60)
        print('✓ All test events published successfully!')
        print('=' * 60)
        
        if queue_exists:
            print('\nCheck the Evaluation Service logs to see if events were processed.')
            print('Look for messages like:')
            print('  - "Received event: model.registered"')
            print('  - "Processing model.registered event for model: Test LLM Model"')
            print('  - "Successfully triggered initial evaluation for model: test-model-123"')
        else:
            print('\nStart the Evaluation Service to consume these events.')
            print('The events will be waiting in the queue.')
        
    except Exception as error:
        print(f'\n✗ Test failed: {error}')
        sys.exit(1)


if __name__ == '__main__':
    main()
