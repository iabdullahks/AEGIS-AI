#!/usr/bin/env python3
"""
Test Event Publishing for Evaluation Service

This script tests the event publishing functionality by:
1. Connecting to RabbitMQ
2. Creating a test consumer
3. Triggering an evaluation
4. Verifying events are published
"""

import asyncio
import json
import sys
import os
from pathlib import Path

# Add src to path
src_path = Path(__file__).parent.parent / "src"
sys.path.insert(0, str(src_path))

import pika
from datetime import datetime


def test_rabbitmq_connection():
    """Test connection to RabbitMQ"""
    print("=" * 60)
    print("Testing RabbitMQ Connection")
    print("=" * 60)
    
    rabbitmq_url = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
    print(f"RabbitMQ URL: {rabbitmq_url}")
    
    try:
        connection = pika.BlockingConnection(pika.URLParameters(rabbitmq_url))
        channel = connection.channel()
        
        # Declare exchange
        channel.exchange_declare(
            exchange='evaluation.events',
            exchange_type='topic',
            durable=True
        )
        
        print("✅ Successfully connected to RabbitMQ")
        print("✅ Exchange 'evaluation.events' declared")
        
        connection.close()
        return True
        
    except Exception as e:
        print(f"❌ Failed to connect to RabbitMQ: {e}")
        return False


def create_test_consumer():
    """Create a test consumer to listen for events"""
    print("\n" + "=" * 60)
    print("Creating Test Consumer")
    print("=" * 60)
    
    rabbitmq_url = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
    
    try:
        connection = pika.BlockingConnection(pika.URLParameters(rabbitmq_url))
        channel = connection.channel()
        
        # Declare exchange
        channel.exchange_declare(
            exchange='evaluation.events',
            exchange_type='topic',
            durable=True
        )
        
        # Create temporary queue
        result = channel.queue_declare(queue='', exclusive=True)
        queue_name = result.method.queue
        
        # Bind to all evaluation events
        channel.queue_bind(
            exchange='evaluation.events',
            queue=queue_name,
            routing_key='evaluation.*'
        )
        
        # Bind to benchmark events
        channel.queue_bind(
            exchange='evaluation.events',
            queue=queue_name,
            routing_key='benchmark.*'
        )
        
        print(f"✅ Created consumer queue: {queue_name}")
        print("✅ Bound to evaluation.* and benchmark.* events")
        print("\n📡 Listening for events (press Ctrl+C to stop)...")
        print("-" * 60)
        
        received_events = []
        
        def callback(ch, method, properties, body):
            try:
                event = json.loads(body)
                received_events.append(event)
                
                print(f"\n📨 Received Event:")
                print(f"   Type: {event['type']}")
                print(f"   ID: {event['id']}")
                print(f"   Source: {event['source']}")
                print(f"   Timestamp: {event['timestamp']}")
                print(f"   Payload: {json.dumps(event['payload'], indent=2)}")
                print("-" * 60)
                
            except Exception as e:
                print(f"❌ Error processing event: {e}")
        
        channel.basic_consume(
            queue=queue_name,
            on_message_callback=callback,
            auto_ack=True
        )
        
        try:
            channel.start_consuming()
        except KeyboardInterrupt:
            print("\n\n✅ Stopped listening for events")
            print(f"📊 Total events received: {len(received_events)}")
            
            if received_events:
                print("\n📋 Event Summary:")
                for event in received_events:
                    print(f"   - {event['type']} at {event['timestamp']}")
        
        connection.close()
        return True
        
    except Exception as e:
        print(f"❌ Failed to create consumer: {e}")
        return False


async def test_event_publisher():
    """Test the event publisher directly"""
    print("\n" + "=" * 60)
    print("Testing Event Publisher")
    print("=" * 60)
    
    try:
        from utils.event_publisher import event_publisher
        
        # Connect to event bus
        print("Connecting to event bus...")
        await event_publisher.connect()
        
        if event_publisher.is_event_bus_connected():
            print("✅ Event publisher connected")
        else:
            print("❌ Event publisher not connected")
            return False
        
        # Publish test events
        print("\nPublishing test events...")
        
        # Test evaluation.started
        await event_publisher.publish(
            event_type='evaluation.started',
            payload={
                'evaluationId': 'test_eval_001',
                'tenant': 'test-tenant',
                'modelName': 'test-model',
                'startedAt': datetime.now().isoformat()
            },
            metadata={'tenantId': 'test-tenant'}
        )
        print("✅ Published evaluation.started event")
        
        await asyncio.sleep(1)
        
        # Test evaluation.completed
        await event_publisher.publish(
            event_type='evaluation.completed',
            payload={
                'evaluationId': 'test_eval_001',
                'tenant': 'test-tenant',
                'modelName': 'test-model',
                'completedAt': datetime.now().isoformat(),
                'summary': {
                    'total_samples': 10,
                    'metrics': {'accuracy': 0.95}
                }
            },
            metadata={'tenantId': 'test-tenant'}
        )
        print("✅ Published evaluation.completed event")
        
        await asyncio.sleep(1)
        
        # Test benchmark.completed
        await event_publisher.publish(
            event_type='benchmark.completed',
            payload={
                'benchmarkId': 'test_benchmark_001',
                'tenant': 'test-tenant',
                'winner': 'Model A',
                'winCounts': {'Model A': 7, 'Model B': 3},
                'totalPrompts': 10,
                'completedAt': datetime.now().isoformat()
            },
            metadata={'tenantId': 'test-tenant'}
        )
        print("✅ Published benchmark.completed event")
        
        # Close connection
        await event_publisher.close()
        print("\n✅ Event publisher test completed successfully")
        
        return True
        
    except Exception as e:
        print(f"❌ Event publisher test failed: {e}")
        import traceback
        traceback.print_exc()
        return False


def print_usage():
    """Print usage instructions"""
    print("\n" + "=" * 60)
    print("Event Publishing Test Script")
    print("=" * 60)
    print("\nUsage:")
    print("  python test-event-publishing.py [command]")
    print("\nCommands:")
    print("  connection  - Test RabbitMQ connection")
    print("  consumer    - Create test consumer to listen for events")
    print("  publisher   - Test event publisher directly")
    print("  all         - Run all tests (default)")
    print("\nEnvironment Variables:")
    print("  RABBITMQ_URL - RabbitMQ connection URL")
    print("                 (default: amqp://guest:guest@localhost:5672/)")
    print("\nExamples:")
    print("  python test-event-publishing.py connection")
    print("  python test-event-publishing.py consumer")
    print("  RABBITMQ_URL=amqp://localhost:5672/ python test-event-publishing.py all")
    print()


async def main():
    """Main test function"""
    command = sys.argv[1] if len(sys.argv) > 1 else 'all'
    
    if command == 'help' or command == '--help' or command == '-h':
        print_usage()
        return
    
    print("\n" + "=" * 60)
    print("Evaluation Service - Event Publishing Test")
    print("=" * 60)
    print(f"Command: {command}")
    print(f"Timestamp: {datetime.now().isoformat()}")
    print("=" * 60)
    
    if command == 'connection' or command == 'all':
        success = test_rabbitmq_connection()
        if not success and command == 'all':
            print("\n❌ Connection test failed, skipping other tests")
            return
    
    if command == 'publisher' or command == 'all':
        success = await test_event_publisher()
        if not success:
            print("\n❌ Publisher test failed")
    
    if command == 'consumer':
        create_test_consumer()
    
    if command == 'all':
        print("\n" + "=" * 60)
        print("All Tests Completed")
        print("=" * 60)
        print("\nTo listen for events from actual evaluations:")
        print("  python test-event-publishing.py consumer")
        print("\nThen in another terminal, start the Evaluation Service:")
        print("  cd src && python app.py")
        print("\nAnd trigger an evaluation through the API")
        print()


if __name__ == '__main__':
    asyncio.run(main())
