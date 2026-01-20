# Event Bus Property-Based Tests

## Overview

This document describes the property-based tests for the Event Bus (RabbitMQ) that validate **Property 4: Event Delivery Guarantee** from the microservices architecture design.

## Property Being Tested

**Property 4: Event Delivery Guarantee**

*For any* event published to the Event Bus, the event should be delivered to all subscribed services at least once, ensuring reliable event propagation.

**Validates: Requirements 3.4**

From the requirements document:
> WHEN a service subscribes to events, THE Event_Bus SHALL deliver events reliably with at-least-once delivery guarantees

## Test File

`event-bus.property.test.ts`

## Prerequisites

### 1. RabbitMQ Deployment

The Event Bus (RabbitMQ) must be deployed and accessible. You can deploy it using:

```bash
cd verifywise-develop/kubernetes/microservices/scripts
./deploy-event-bus.sh
```

Or follow the [Event Bus Deployment Guide](../EVENT_BUS_DEPLOYMENT_GUIDE.md).

### 2. Access to RabbitMQ

The tests need to connect to RabbitMQ. You have two options:

#### Option A: Port Forward (Recommended for Local Testing)

```bash
# Get RabbitMQ credentials
RABBITMQ_USER=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d)
RABBITMQ_PASS=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d)

# Port forward RabbitMQ
kubectl port-forward -n verifywise svc/rabbitmq 5672:5672

# Set environment variable for tests
export RABBITMQ_URL="amqp://$RABBITMQ_USER:$RABBITMQ_PASS@localhost:5672"
```

#### Option B: Direct Cluster Access

If running tests from within the cluster:

```bash
export RABBITMQ_URL="amqp://verifywise:PASSWORD@rabbitmq.verifywise.svc.cluster.local:5672"
```

### 3. Install Dependencies

```bash
cd verifywise-develop/kubernetes/microservices/tests
npm install
```

## Running the Tests

### Run All Event Bus Property Tests

```bash
cd verifywise-develop/kubernetes/microservices/tests
npm test event-bus.property.test.ts
```

### Run with Verbose Output

```bash
npm run test:verbose event-bus.property.test.ts
```

### Run Specific Test

```bash
npm test -- -t "should deliver any published event to all subscribed consumers at least once"
```

## Test Properties

The test suite validates four key properties:

### Property 1: At-Least-Once Delivery to All Subscribers

**Test:** `should deliver any published event to all subscribed consumers at least once`

**What it tests:**
- For any event type (user, project, risk, model)
- For any event payload
- For any number of subscribers (1-5)
- Each subscriber receives the event at least once

**How it works:**
1. Generates random exchange names, event payloads, and subscriber counts
2. Creates multiple subscriber queues bound to the exchange
3. Publishes an event to the exchange
4. Verifies each subscriber received the event at least once
5. Runs 100+ iterations with different random inputs

**Property-Based Testing Approach:**
- Uses `fast-check` to generate random test cases
- Tests across a wide range of inputs automatically
- Validates the universal property holds for all cases

### Property 2: Rapid Event Delivery

**Test:** `should deliver all events when multiple events are published rapidly`

**What it tests:**
- Events published in rapid succession are all delivered
- No events are lost when publishing multiple events quickly
- Order and completeness of delivery

**How it works:**
1. Generates 2-10 random events
2. Publishes all events rapidly to the same exchange
3. Verifies all events are delivered to the subscriber
4. Checks that all event IDs are present in received messages

### Property 3: Durable Message Persistence

**Test:** `should deliver events to subscribers that connect after publication`

**What it tests:**
- Messages persist when using durable queues
- Subscribers can receive messages published before they connected
- Message persistence across queue lifecycle

**How it works:**
1. Creates a durable queue bound to an exchange
2. Publishes a persistent event
3. Simulates a "late subscriber" by consuming after publication
4. Verifies the message was persisted and delivered

### Property 4: Routing Key Filtering

**Test:** `should deliver events only to subscribers matching the routing key pattern`

**What it tests:**
- Events are routed correctly based on routing keys
- Subscribers only receive events matching their binding pattern
- Wildcard patterns work correctly

**How it works:**
1. Creates three queues with different routing patterns:
   - Exact match (e.g., `user.created`)
   - Non-matching (e.g., `user.archived`)
   - Wildcard (e.g., `#`)
2. Publishes an event with a specific routing key
3. Verifies:
   - Matching queue receives the event
   - Non-matching queue does NOT receive the event
   - Wildcard queue receives the event

## Test Configuration

### Minimum Iterations

Each property test runs a minimum of **100 iterations** as specified in the design document:

```typescript
{ 
  numRuns: MIN_RUNS,  // 100
  verbose: true,
  endOnFailure: true
}
```

This ensures comprehensive coverage across many random inputs.

### Timeout

Tests have a 60-second timeout to accommodate:
- Connection setup
- Multiple iterations
- Message routing delays
- Cleanup operations

### Test Isolation

Each test:
- Creates unique queue names using timestamps and random IDs
- Cleans up all created queues after completion
- Uses auto-delete queues where appropriate
- Ensures no interference between test runs

## Understanding Property-Based Testing

### What is Property-Based Testing?

Property-based testing (PBT) validates that a property holds true for all possible inputs, not just specific examples. Instead of writing:

```typescript
// Example-based test
it('should deliver event to subscriber', () => {
  publish({ type: 'user.created', id: '123' });
  expect(receive()).toEqual({ type: 'user.created', id: '123' });
});
```

We write:

```typescript
// Property-based test
it('should deliver ANY event to ALL subscribers', () => {
  fc.assert(
    fc.asyncProperty(
      fc.string(),  // Generate random event types
      fc.record(), // Generate random payloads
      fc.integer(), // Generate random subscriber counts
      async (eventType, payload, subscriberCount) => {
        // Test the property holds for these random inputs
      }
    ),
    { numRuns: 100 }  // Run 100 times with different inputs
  );
});
```

### Benefits for Event Bus Testing

1. **Comprehensive Coverage**: Tests 100+ different combinations automatically
2. **Edge Case Discovery**: Finds issues with unusual inputs we might not think of
3. **Confidence**: If property holds for 100 random cases, it likely holds for all cases
4. **Regression Prevention**: Continues to test new random cases on each run

### Why This Matters for Event Delivery

Event delivery is a universal property - it should work for:
- Any event type
- Any payload structure
- Any number of subscribers
- Any routing key pattern

Property-based testing validates this universality automatically.

## Interpreting Test Results

### Success

```
PASS  event-bus.property.test.ts
  Event Bus Property-Based Tests
    Property 4: Event Delivery Guarantee
      ✓ should deliver any published event to all subscribed consumers at least once (5234ms)
      ✓ should deliver all events when multiple events are published rapidly (4891ms)
      ✓ should deliver events to subscribers that connect after publication (3456ms)
      ✓ should deliver events only to subscribers matching the routing key pattern (6123ms)

Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
```

This means the event delivery guarantee property holds for all tested cases.

### Failure

If a test fails, fast-check will provide a **counterexample** - the specific input that caused the failure:

```
Error: Property failed after 23 successful runs
Counterexample: ["user.events", {"action":"created","entityId":"abc-123"}, 3]
```

This tells you:
- The property failed on the 23rd iteration
- The failing inputs were: exchange "user.events", action "created", 3 subscribers
- You can use these exact inputs to reproduce and debug the issue

## Troubleshooting

### Connection Refused

**Error:** `Failed to connect to RabbitMQ at amqp://localhost:5672`

**Solution:**
1. Verify RabbitMQ is running: `kubectl get pods -n verifywise -l app=rabbitmq`
2. Ensure port forwarding is active: `kubectl port-forward -n verifywise svc/rabbitmq 5672:5672`
3. Check credentials are correct

### Tests Timeout

**Error:** `Timeout - Async callback was not invoked within the 60000 ms timeout`

**Solution:**
1. Check RabbitMQ is healthy: `kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics ping`
2. Verify network connectivity
3. Check RabbitMQ logs: `kubectl logs -n verifywise rabbitmq-0`

### Messages Not Delivered

**Error:** `expect(messages.length).toBeGreaterThanOrEqual(1)`

**Solution:**
1. Verify exchanges exist: Run `./test-event-bus.sh` to check configuration
2. Check queue bindings are correct
3. Verify message persistence settings
4. Check dead letter queues for failed messages

### Property Test Failures

If a property test fails:

1. **Note the counterexample** - fast-check will show the exact inputs that failed
2. **Reproduce manually** - Use the counterexample to create a specific test
3. **Check RabbitMQ state** - Look at queues, exchanges, and bindings
4. **Review logs** - Check RabbitMQ logs for errors during the test
5. **Isolate the issue** - Run just that one property test with verbose output

## Integration with CI/CD

### GitHub Actions Example

```yaml
name: Event Bus Property Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Kubernetes
        uses: helm/kind-action@v1
      
      - name: Deploy RabbitMQ
        run: |
          cd kubernetes/microservices/scripts
          ./deploy-event-bus.sh
      
      - name: Wait for RabbitMQ
        run: |
          kubectl wait --for=condition=ready pod -l app=rabbitmq -n verifywise --timeout=300s
      
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '20'
      
      - name: Install Dependencies
        run: |
          cd kubernetes/microservices/tests
          npm install
      
      - name: Port Forward RabbitMQ
        run: |
          kubectl port-forward -n verifywise svc/rabbitmq 5672:5672 &
          sleep 5
      
      - name: Run Property Tests
        env:
          RABBITMQ_URL: amqp://verifywise:verifywise@localhost:5672
        run: |
          cd kubernetes/microservices/tests
          npm test event-bus.property.test.ts
```

## References

- [Design Document - Property 4](../../.kiro/specs/microservices-architecture/design.md#property-4-event-delivery-guarantee)
- [Requirements Document - Requirement 3.4](../../.kiro/specs/microservices-architecture/requirements.md#requirement-3-service-communication)
- [Event Bus Deployment Guide](../EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [fast-check Documentation](https://fast-check.dev/)
- [RabbitMQ Documentation](https://www.rabbitmq.com/documentation.html)

## Next Steps

After validating event bus reliability:

1. ✅ Event delivery guarantee validated
2. Deploy microservices that use the event bus
3. Implement service-specific event handlers
4. Add monitoring for event delivery metrics
5. Set up alerting for event delivery failures
6. Implement dead letter queue monitoring
