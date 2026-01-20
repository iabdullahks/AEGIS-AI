# RabbitMQ Event Bus for VerifyWise Microservices

## Overview

This document describes the RabbitMQ event bus deployment for VerifyWise microservices architecture. The event bus enables asynchronous, event-driven communication between services, ensuring loose coupling and scalability.

## Architecture

### Technology Choice: RabbitMQ

We chose RabbitMQ over Apache Kafka for the following reasons:
- **Simpler Operations**: Easier to deploy and manage for our scale
- **Topic-Based Routing**: Excellent support for flexible event routing patterns
- **Delivery Guarantees**: Strong at-least-once delivery guarantees
- **Management Tools**: Built-in management UI and monitoring
- **Team Experience**: Existing team familiarity with RabbitMQ

### Event Bus Topology

The event bus uses a **topic exchange pattern** with the following structure:

```
┌─────────────────────────────────────────────────────────────┐
│                     Event Publishers                         │
│  (Auth, Project, Risk, Model, Policy, Evaluation Services)  │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   Topic Exchanges                            │
│  • user.events      • model.events                          │
│  • project.events   • policy.events                         │
│  • risk.events      • evaluation.events                     │
│  • notification.events                                       │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   Service Queues                             │
│  (Each service creates queues for events it consumes)       │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                  Event Consumers                             │
│  (Notification, Risk, Evaluation, Reporting Services)       │
└─────────────────────────────────────────────────────────────┘
```

### Dead Letter Queue (DLQ) Pattern

Failed message processing is handled through dead letter queues:

```
Failed Message → DLX (Dead Letter Exchange) → Domain-specific DLQ
```

Each domain has its own DLQ:
- `user.events.dlq`
- `project.events.dlq`
- `risk.events.dlq`
- `model.events.dlq`
- `policy.events.dlq`
- `evaluation.events.dlq`
- `notification.events.dlq`

## Deployment

### Prerequisites

- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl configured
- `verifywise` namespace created

### Deploy Event Bus

```bash
cd verifywise-develop/kubernetes/microservices
./scripts/deploy-event-bus.sh
```

This script will:
1. Deploy RabbitMQ StatefulSet with persistent storage
2. Create RabbitMQ services (AMQP, Management UI, Prometheus)
3. Configure exchanges for each domain
4. Set up dead letter queues
5. Create example service queues

### Manual Deployment

If you prefer manual deployment:

```bash
# Deploy RabbitMQ
kubectl apply -f infrastructure/event-bus-rabbitmq.yaml

# Wait for RabbitMQ to be ready
kubectl wait --for=condition=ready pod -l app=rabbitmq -n verifywise --timeout=300s

# Configure exchanges and queues
kubectl apply -f infrastructure/event-bus-setup.yaml

# Wait for setup to complete
kubectl wait --for=condition=complete job/rabbitmq-setup -n verifywise --timeout=120s
```

## Configuration

### RabbitMQ Settings

Key configuration parameters (in `event-bus-rabbitmq.yaml`):

```yaml
# Memory threshold (60% of available memory)
vm_memory_high_watermark.relative = 0.6

# Disk space threshold (2GB minimum)
disk_free_limit.absolute = 2GB

# Message TTL (24 hours for queues with DLQ)
x-message-ttl: 86400000

# High availability policy
ha-mode: all
ha-sync-mode: automatic
```

### Credentials

Default credentials are stored in Kubernetes secrets:

```bash
# Get username
kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d

# Get password
kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d
```

**⚠️ IMPORTANT**: Change the default password in production!

Update the secret:
```bash
kubectl create secret generic rabbitmq-secret \
  --from-literal=rabbitmq-username=verifywise \
  --from-literal=rabbitmq-password=YOUR_SECURE_PASSWORD \
  --from-literal=rabbitmq-erlang-cookie=YOUR_ERLANG_COOKIE \
  --dry-run=client -o yaml | kubectl apply -n verifywise -f -
```

## Access

### Management UI

Access the RabbitMQ Management UI:

```bash
kubectl port-forward -n verifywise svc/rabbitmq 15672:15672
```

Then open: http://localhost:15672

### AMQP Connection

Services connect to RabbitMQ using:

```
amqp://verifywise:PASSWORD@rabbitmq.verifywise.svc.cluster.local:5672
```

### Prometheus Metrics

Metrics are available at:

```
http://rabbitmq.verifywise.svc.cluster.local:15692/metrics
```

## Event Schema

### Standard Event Format

All events follow this schema:

```typescript
interface DomainEvent {
  id: string;                    // Unique event ID
  type: string;                  // Event type (e.g., "user.registered")
  source: string;                // Source service (e.g., "auth-service")
  timestamp: Date;               // Event timestamp
  correlationId: string;         // Request correlation ID
  payload: Record<string, any>;  // Event-specific data
  metadata: EventMetadata;       // Additional metadata
}

interface EventMetadata {
  userId?: string;               // User who triggered the event
  tenantId?: string;             // Multi-tenancy support
  version: string;               // Event schema version
  retryCount: number;            // Number of retry attempts
}
```

### Event Types by Domain

**User Events** (`user.events` exchange):
- `user.registered`
- `user.logged_in`
- `user.logged_out`
- `user.updated`
- `user.deleted`
- `role.assigned`
- `role.revoked`

**Project Events** (`project.events` exchange):
- `project.created`
- `project.updated`
- `project.deleted`
- `assessment.created`
- `assessment.completed`
- `task.created`
- `task.assigned`
- `task.completed`

**Risk Events** (`risk.events` exchange):
- `risk.identified`
- `risk.assessed`
- `risk.mitigated`
- `risk.escalated`
- `vendor.added`
- `vendor.risk_identified`

**Model Events** (`model.events` exchange):
- `model.registered`
- `model.updated`
- `model.deployed`
- `model.retired`
- `model.version_created`
- `model.risk_identified`

**Policy Events** (`policy.events` exchange):
- `policy.created`
- `policy.updated`
- `policy.approved`
- `policy.published`
- `policy.archived`
- `policy.acknowledged`

**Evaluation Events** (`evaluation.events` exchange):
- `evaluation.started`
- `evaluation.completed`
- `evaluation.failed`
- `benchmark.completed`

**Notification Events** (`notification.events` exchange):
- `notification.sent`
- `notification.failed`
- `webhook.triggered`
- `integration.connected`
- `integration.disconnected`

## Service Integration

### Publishing Events

Example of publishing an event from a service:

```typescript
import amqp from 'amqplib';

class EventPublisher {
  private connection: amqp.Connection;
  private channel: amqp.Channel;
  
  async connect() {
    this.connection = await amqp.connect(process.env.RABBITMQ_URL);
    this.channel = await this.connection.createChannel();
  }
  
  async publish(exchange: string, routingKey: string, event: DomainEvent) {
    const message = Buffer.from(JSON.stringify(event));
    
    this.channel.publish(
      exchange,
      routingKey,
      message,
      {
        persistent: true,
        contentType: 'application/json',
        correlationId: event.correlationId,
        timestamp: Date.now()
      }
    );
  }
}

// Usage
const publisher = new EventPublisher();
await publisher.connect();

await publisher.publish('user.events', 'user.registered', {
  id: generateId(),
  type: 'user.registered',
  source: 'auth-service',
  timestamp: new Date(),
  correlationId: getCorrelationId(),
  payload: {
    userId: user.id,
    email: user.email
  },
  metadata: {
    version: '1.0',
    retryCount: 0
  }
});
```

### Consuming Events

Example of consuming events in a service:

```typescript
class EventConsumer {
  private connection: amqp.Connection;
  private channel: amqp.Channel;
  
  async connect() {
    this.connection = await amqp.connect(process.env.RABBITMQ_URL);
    this.channel = await this.connection.createChannel();
  }
  
  async subscribe(
    exchange: string,
    queueName: string,
    routingKey: string,
    handler: (event: DomainEvent) => Promise<void>
  ) {
    // Assert exchange exists
    await this.channel.assertExchange(exchange, 'topic', { durable: true });
    
    // Create queue with DLQ configuration
    await this.channel.assertQueue(queueName, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': 'dlx',
        'x-dead-letter-routing-key': routingKey,
        'x-message-ttl': 86400000 // 24 hours
      }
    });
    
    // Bind queue to exchange
    await this.channel.bindQueue(queueName, exchange, routingKey);
    
    // Consume messages
    await this.channel.consume(queueName, async (msg) => {
      if (!msg) return;
      
      try {
        const event: DomainEvent = JSON.parse(msg.content.toString());
        await handler(event);
        this.channel.ack(msg);
      } catch (error) {
        console.error('Error processing event:', error);
        // Reject and send to DLQ
        this.channel.nack(msg, false, false);
      }
    });
  }
}

// Usage
const consumer = new EventConsumer();
await consumer.connect();

await consumer.subscribe(
  'user.events',
  'notification-service.user.events',
  'user.registered',
  async (event) => {
    // Send welcome email
    await emailService.sendWelcomeEmail(event.payload.email);
  }
);
```

## Monitoring

### Health Checks

Check RabbitMQ health:

```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics ping
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics check_running
```

### Queue Monitoring

View queue status:

```bash
# Port forward to management UI
kubectl port-forward -n verifywise svc/rabbitmq 15672:15672

# Or use rabbitmqadmin
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin list queues name messages
```

### Prometheus Metrics

Key metrics to monitor:

- `rabbitmq_queue_messages` - Number of messages in queues
- `rabbitmq_queue_messages_ready` - Messages ready for delivery
- `rabbitmq_queue_messages_unacknowledged` - Messages being processed
- `rabbitmq_channel_consumers` - Number of active consumers
- `rabbitmq_connections` - Number of active connections
- `rabbitmq_queue_messages_published_total` - Total messages published
- `rabbitmq_queue_messages_delivered_total` - Total messages delivered

### Alerting

Recommended alerts:

```yaml
- alert: RabbitMQDown
  expr: up{job="rabbitmq"} == 0
  for: 2m
  
- alert: RabbitMQHighQueueDepth
  expr: rabbitmq_queue_messages > 1000
  for: 5m
  
- alert: RabbitMQDeadLetterQueueGrowing
  expr: rate(rabbitmq_queue_messages{queue=~".*\\.dlq"}[5m]) > 0
  for: 5m
  
- alert: RabbitMQNoConsumers
  expr: rabbitmq_channel_consumers == 0
  for: 5m
```

## Troubleshooting

### Common Issues

**1. RabbitMQ pod not starting**

Check pod status and logs:
```bash
kubectl get pods -n verifywise -l app=rabbitmq
kubectl describe pod -n verifywise rabbitmq-0
kubectl logs -n verifywise rabbitmq-0
```

**2. Setup job failing**

Check job logs:
```bash
kubectl logs -n verifywise job/rabbitmq-setup
```

**3. Messages not being delivered**

Check queue bindings:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin list bindings
```

**4. Dead letter queue filling up**

Inspect failed messages:
```bash
kubectl port-forward -n verifywise svc/rabbitmq 15672:15672
# Access UI and check DLQ messages
```

### Debugging Commands

```bash
# List all exchanges
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin list exchanges

# List all queues
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin list queues

# List all bindings
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin list bindings

# Get queue details
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin show queue name=QUEUE_NAME

# Purge a queue (careful!)
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin purge queue name=QUEUE_NAME
```

## Scaling

### Horizontal Scaling

To scale RabbitMQ to a cluster:

1. Update the StatefulSet replicas:
```bash
kubectl scale statefulset rabbitmq -n verifywise --replicas=3
```

2. Verify cluster formation:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqctl cluster_status
```

### Vertical Scaling

Update resource limits in `event-bus-rabbitmq.yaml`:

```yaml
resources:
  requests:
    memory: "1Gi"
    cpu: "500m"
  limits:
    memory: "2Gi"
    cpu: "1000m"
```

## Backup and Recovery

### Backup Definitions

Export RabbitMQ definitions (exchanges, queues, bindings):

```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin export definitions.json
```

### Restore Definitions

```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin import definitions.json
```

### Persistent Data

RabbitMQ data is stored in a PersistentVolumeClaim. To backup:

```bash
# Create a snapshot of the PVC (cloud provider specific)
# For example, on AWS EKS:
aws ec2 create-snapshot --volume-id vol-xxxxx --description "RabbitMQ backup"
```

## Security

### Network Policies

Restrict access to RabbitMQ:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: rabbitmq-policy
  namespace: verifywise
spec:
  podSelector:
    matchLabels:
      app: rabbitmq
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: auth-service
    - podSelector:
        matchLabels:
          app: project-service
    # Add other services...
    ports:
    - protocol: TCP
      port: 5672
```

### TLS/SSL

For production, enable TLS:

1. Create TLS certificates
2. Update RabbitMQ configuration
3. Update service connection strings to use `amqps://`

## Performance Tuning

### Prefetch Count

Set appropriate prefetch count for consumers:

```typescript
await channel.prefetch(10); // Process 10 messages at a time
```

### Publisher Confirms

Enable publisher confirms for reliability:

```typescript
await channel.confirmSelect();
channel.publish(exchange, routingKey, message, {}, (err, ok) => {
  if (err) {
    console.error('Message not confirmed:', err);
  }
});
```

### Connection Pooling

Reuse connections and channels:

```typescript
// Create one connection per service
// Create one channel per thread/worker
```

## References

- [RabbitMQ Documentation](https://www.rabbitmq.com/documentation.html)
- [RabbitMQ Best Practices](https://www.rabbitmq.com/best-practices.html)
- [Event-Driven Architecture Patterns](https://martinfowler.com/articles/201701-event-driven.html)
- [VerifyWise Design Document](../design.md)

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review RabbitMQ logs
3. Consult the VerifyWise team documentation
4. Open an issue in the project repository
