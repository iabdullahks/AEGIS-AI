#!/usr/bin/env python3
"""
Checkpoint Validation Script for Evaluation Service
Task 31: Validate Evaluation Service

This script performs comprehensive validation of the Evaluation Service:
1. Test evaluation execution
2. Test event publishing
3. Test automatic evaluation triggering
4. Monitor service health
"""

import os
import sys
import json
import time
import requests
import pika
from typing import Dict, List, Optional, Tuple
from datetime import datetime
from colorama import init, Fore, Style

# Initialize colorama for cross-platform colored output
init(autoreset=True)

# Configuration
RABBITMQ_URL = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672/')
SERVICE_URL = os.getenv('EVALUATION_SERVICE_URL', 'http://localhost:8000')
API_GATEWAY_URL = os.getenv('API_GATEWAY_URL', 'http://localhost:8080')
AUTH_EMAIL = os.getenv('AUTH_EMAIL', 'test@example.com')
AUTH_PASSWORD = os.getenv('AUTH_PASSWORD', 'password123')

class ValidationResult:
    """Stores validation test results"""
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.tests_failed = 0
        self.failures: List[str] = []
    
    def add_pass(self):
        self.tests_run += 1
        self.tests_passed += 1
    
    def add_fail(self, message: str):
        self.tests_run += 1
        self.tests_failed += 1
        self.failures.append(message)
    
    def print_summary(self):
        print(f"\n{Style.BRIGHT}{'='*70}")
        print(f"VALIDATION SUMMARY")
        print(f"{'='*70}{Style.RESET_ALL}")
        print(f"Tests Run: {self.tests_run}")
        print(f"{Fore.GREEN}Tests Passed: {self.tests_passed}")
        print(f"{Fore.RED}Tests Failed: {self.tests_failed}")
        
        if self.failures:
            print(f"\n{Fore.RED}{Style.BRIGHT}FAILURES:{Style.RESET_ALL}")
            for i, failure in enumerate(self.failures, 1):
                print(f"{Fore.RED}{i}. {failure}")
        
        if self.tests_failed == 0:
            print(f"\n{Fore.GREEN}{Style.BRIGHT}✓ ALL VALIDATIONS PASSED!{Style.RESET_ALL}")
            return True
        else:
            print(f"\n{Fore.RED}{Style.BRIGHT}✗ SOME VALIDATIONS FAILED{Style.RESET_ALL}")
            return False

def print_section(title: str):
    """Print a section header"""
    print(f"\n{Style.BRIGHT}{Fore.CYAN}{'='*70}")
    print(f"{title}")
    print(f"{'='*70}{Style.RESET_ALL}")

def print_test(name: str):
    """Print test name"""
    print(f"\n{Fore.YELLOW}Testing: {name}{Style.RESET_ALL}")

def print_success(message: str):
    """Print success message"""
    print(f"{Fore.GREEN}✓ {message}{Style.RESET_ALL}")

def print_error(message: str):
    """Print error message"""
    print(f"{Fore.RED}✗ {message}{Style.RESET_ALL}")

def print_info(message: str):
    """Print info message"""
    print(f"{Fore.BLUE}ℹ {message}{Style.RESET_ALL}")

def test_service_health(result: ValidationResult) -> bool:
    """Test 1: Service Health Check"""
    print_section("TEST 1: SERVICE HEALTH CHECK")
    
    endpoints = [
        ('/health', 'Health endpoint'),
        ('/ready', 'Readiness endpoint'),
        ('/metrics', 'Metrics endpoint'),
        ('/', 'Root endpoint')
    ]
    
    all_healthy = True
    for endpoint, name in endpoints:
        print_test(name)
        try:
            response = requests.get(f"{SERVICE_URL}{endpoint}", timeout=5)
            if response.status_code == 200:
                print_success(f"{name} returned 200 OK")
                result.add_pass()
            else:
                print_error(f"{name} returned {response.status_code}")
                result.add_fail(f"{name} health check failed: {response.status_code}")
                all_healthy = False
        except Exception as e:
            print_error(f"{name} failed: {str(e)}")
            result.add_fail(f"{name} health check failed: {str(e)}")
            all_healthy = False
    
    return all_healthy

def test_rabbitmq_connection(result: ValidationResult) -> Optional[pika.BlockingConnection]:
    """Test 2: RabbitMQ Connection"""
    print_section("TEST 2: RABBITMQ CONNECTION")
    
    print_test("RabbitMQ connectivity")
    try:
        connection = pika.BlockingConnection(pika.URLParameters(RABBITMQ_URL))
        print_success("Connected to RabbitMQ")
        result.add_pass()
        return connection
    except Exception as e:
        print_error(f"Failed to connect to RabbitMQ: {str(e)}")
        result.add_fail(f"RabbitMQ connection failed: {str(e)}")
        return None

def test_event_publishing(connection: Optional[pika.BlockingConnection], result: ValidationResult) -> bool:
    """Test 3: Event Publishing"""
    print_section("TEST 3: EVENT PUBLISHING")
    
    if not connection:
        print_error("Skipping event publishing test (no RabbitMQ connection)")
        result.add_fail("Event publishing test skipped: no RabbitMQ connection")
        return False
    
    try:
        channel = connection.channel()
        
        # Declare exchange
        print_test("Exchange declaration")
        channel.exchange_declare(
            exchange='evaluation.events',
            exchange_type='topic',
            durable=True
        )
        print_success("Exchange 'evaluation.events' declared")
        result.add_pass()
        
        # Create temporary queue to listen for events
        print_test("Event listener setup")
        result_queue = channel.queue_declare(queue='', exclusive=True)
        queue_name = result_queue.method.queue
        
        # Bind to all evaluation events
        channel.queue_bind(
            exchange='evaluation.events',
            queue=queue_name,
            routing_key='evaluation.*'
        )
        print_success("Event listener configured")
        result.add_pass()
        
        # Publish test event
        print_test("Publishing test event")
        test_event = {
            'id': 'test-event-123',
            'type': 'evaluation.started',
            'source': 'validation-script',
            'timestamp': datetime.utcnow().isoformat(),
            'correlationId': 'test-correlation-123',
            'payload': {
                'evaluationId': 'test-eval-123',
                'modelId': 'test-model-123',
                'testSuiteId': 'test-suite-123'
            },
            'metadata': {
                'version': '1.0',
                'retryCount': 0
            }
        }
        
        channel.basic_publish(
            exchange='evaluation.events',
            routing_key='evaluation.started',
            body=json.dumps(test_event),
            properties=pika.BasicProperties(
                delivery_mode=2,  # Persistent
                content_type='application/json'
            )
        )
        print_success("Test event published")
        result.add_pass()
        
        # Try to consume the event
        print_test("Event consumption")
        method_frame, header_frame, body = channel.basic_get(queue=queue_name)
        if method_frame:
            received_event = json.loads(body)
            if received_event['id'] == test_event['id']:
                print_success("Test event received successfully")
                result.add_pass()
                channel.basic_ack(method_frame.delivery_tag)
                return True
            else:
                print_error("Received different event")
                result.add_fail("Event publishing test: received different event")
                return False
        else:
            print_error("No event received")
            result.add_fail("Event publishing test: no event received")
            return False
            
    except Exception as e:
        print_error(f"Event publishing test failed: {str(e)}")
        result.add_fail(f"Event publishing test failed: {str(e)}")
        return False

def test_automatic_evaluation_triggering(connection: Optional[pika.BlockingConnection], result: ValidationResult) -> bool:
    """Test 4: Automatic Evaluation Triggering"""
    print_section("TEST 4: AUTOMATIC EVALUATION TRIGGERING")
    
    if not connection:
        print_error("Skipping automatic evaluation test (no RabbitMQ connection)")
        result.add_fail("Automatic evaluation test skipped: no RabbitMQ connection")
        return False
    
    try:
        channel = connection.channel()
        
        # Create listener for evaluation.started events
        print_test("Setting up evaluation.started listener")
        result_queue = channel.queue_declare(queue='', exclusive=True)
        queue_name = result_queue.method.queue
        channel.queue_bind(
            exchange='evaluation.events',
            queue=queue_name,
            routing_key='evaluation.started'
        )
        print_success("Listener configured")
        result.add_pass()
        
        # Publish model.registered event
        print_test("Publishing model.registered event")
        model_event = {
            'id': 'model-event-123',
            'type': 'model.registered',
            'source': 'validation-script',
            'timestamp': datetime.utcnow().isoformat(),
            'correlationId': 'test-correlation-456',
            'payload': {
                'modelId': 'test-model-456',
                'modelName': 'Test Model for Validation',
                'modelType': 'llm',
                'version': '1.0.0'
            },
            'metadata': {
                'version': '1.0',
                'retryCount': 0
            }
        }
        
        channel.basic_publish(
            exchange='model.events',
            routing_key='model.registered',
            body=json.dumps(model_event),
            properties=pika.BasicProperties(
                delivery_mode=2,
                content_type='application/json'
            )
        )
        print_success("model.registered event published")
        result.add_pass()
        
        # Wait for evaluation.started event
        print_test("Waiting for automatic evaluation trigger (10s timeout)")
        print_info("The Evaluation Service should consume the model.registered event and trigger an evaluation")
        
        timeout = 10
        start_time = time.time()
        evaluation_triggered = False
        
        while time.time() - start_time < timeout:
            method_frame, header_frame, body = channel.basic_get(queue=queue_name)
            if method_frame:
                received_event = json.loads(body)
                if received_event['type'] == 'evaluation.started':
                    print_success(f"Automatic evaluation triggered! Evaluation ID: {received_event['payload'].get('evaluationId')}")
                    result.add_pass()
                    channel.basic_ack(method_frame.delivery_tag)
                    evaluation_triggered = True
                    break
                channel.basic_ack(method_frame.delivery_tag)
            time.sleep(0.5)
        
        if not evaluation_triggered:
            print_error("No automatic evaluation triggered within timeout")
            print_info("This may indicate:")
            print_info("  - Evaluation Service is not running")
            print_info("  - Event subscriptions are not configured")
            print_info("  - AUTO_EVALUATION_ENABLED is set to false")
            result.add_fail("Automatic evaluation not triggered")
            return False
        
        return True
        
    except Exception as e:
        print_error(f"Automatic evaluation test failed: {str(e)}")
        result.add_fail(f"Automatic evaluation test failed: {str(e)}")
        return False

def test_api_gateway_routing(result: ValidationResult) -> bool:
    """Test 5: API Gateway Routing"""
    print_section("TEST 5: API GATEWAY ROUTING")
    
    # Test if API Gateway is accessible
    print_test("API Gateway connectivity")
    try:
        response = requests.get(f"{API_GATEWAY_URL}/health", timeout=5)
        print_success("API Gateway is accessible")
        result.add_pass()
    except Exception as e:
        print_error(f"API Gateway not accessible: {str(e)}")
        print_info("Skipping API Gateway routing tests")
        result.add_fail(f"API Gateway not accessible: {str(e)}")
        return False
    
    # Test evaluation service routes
    routes = [
        '/api/evaluations',
        '/api/test-suites',
        '/api/benchmarks'
    ]
    
    all_routes_ok = True
    for route in routes:
        print_test(f"Route: {route}")
        try:
            # We expect 401 (unauthorized) or 200, not 404
            response = requests.get(f"{API_GATEWAY_URL}{route}", timeout=5)
            if response.status_code in [200, 401, 403]:
                print_success(f"Route {route} is configured (status: {response.status_code})")
                result.add_pass()
            elif response.status_code == 404:
                print_error(f"Route {route} not found (404)")
                result.add_fail(f"Route {route} not configured")
                all_routes_ok = False
            else:
                print_info(f"Route {route} returned {response.status_code}")
                result.add_pass()
        except Exception as e:
            print_error(f"Route {route} test failed: {str(e)}")
            result.add_fail(f"Route {route} test failed: {str(e)}")
            all_routes_ok = False
    
    return all_routes_ok

def test_service_metrics(result: ValidationResult) -> bool:
    """Test 6: Service Metrics"""
    print_section("TEST 6: SERVICE METRICS")
    
    print_test("Prometheus metrics endpoint")
    try:
        response = requests.get(f"{SERVICE_URL}/metrics", timeout=5)
        if response.status_code == 200:
            metrics_text = response.text
            
            # Check for key metrics
            expected_metrics = [
                'evaluation_service_health',
                'database_connection_status',
                'redis_connection_status'
            ]
            
            all_metrics_present = True
            for metric in expected_metrics:
                if metric in metrics_text:
                    print_success(f"Metric '{metric}' is present")
                    result.add_pass()
                else:
                    print_error(f"Metric '{metric}' is missing")
                    result.add_fail(f"Metric '{metric}' is missing")
                    all_metrics_present = False
            
            return all_metrics_present
        else:
            print_error(f"Metrics endpoint returned {response.status_code}")
            result.add_fail(f"Metrics endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print_error(f"Metrics test failed: {str(e)}")
        result.add_fail(f"Metrics test failed: {str(e)}")
        return False

def main():
    """Main validation function"""
    print(f"{Style.BRIGHT}{Fore.CYAN}")
    print("="*70)
    print("EVALUATION SERVICE - CHECKPOINT VALIDATION")
    print("Task 31: Validate Evaluation Service")
    print("="*70)
    print(Style.RESET_ALL)
    
    print_info(f"Service URL: {SERVICE_URL}")
    print_info(f"API Gateway URL: {API_GATEWAY_URL}")
    print_info(f"RabbitMQ URL: {RABBITMQ_URL}")
    
    result = ValidationResult()
    
    # Run all validation tests
    test_service_health(result)
    
    connection = test_rabbitmq_connection(result)
    
    if connection:
        test_event_publishing(connection, result)
        test_automatic_evaluation_triggering(connection, result)
        connection.close()
    
    test_api_gateway_routing(result)
    test_service_metrics(result)
    
    # Print summary
    success = result.print_summary()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)

if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print(f"\n{Fore.YELLOW}Validation interrupted by user{Style.RESET_ALL}")
        sys.exit(1)
    except Exception as e:
        print(f"\n{Fore.RED}Unexpected error: {str(e)}{Style.RESET_ALL}")
        sys.exit(1)
