# Event Bus Quick Reference

## Quick Commands

### Deploy Event Bus

```bash
cd verifywise-develop/kubernetes/microservices/scripts
./deploy-event-bus.sh
```

### Test Event Bus

```bash
./test-event-bus.sh
```

### Access Management UI

```bash
kubectl port-forward -n verifywise svc/rabbitmq 15672:15672
# Open http://localhost:15672
# Username: verifywise
# Password: (from secret)
```

### Get Credentials

```bash
kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d
kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d
```

## Connection String

```
amqp://verifywise:PASSWORD@rabbitmq.verifywise.svc.cluster.local:5672
```

## Event Exchanges

| Exchange | Purpose | Event Types |
|----------|---------|-------------|
| `user.events` | User & auth events | user.registered, user.logged_in, user.updated, user.deleted, role.assigned |
| `project.events` | Project events | project.created, project.updated, assessment.completed, task.assigned |
| `risk.events` | Risk events | risk.identified, risk.assessed, risk.mitigated, vendor.added |
| `model.events` | Model events | model.registered, model.updated, model.deployed, model.version_created |
| `policy.events` | Policy events | policy.created, policy.approved, policy.published, policy.acknowledged |
| `evaluation.events` | Evaluation events | evaluation.started, evaluation.completed, evaluation.failed |
| `notification.events` | Notification events | notification.sent, notification.failed, webhook.triggered |

## Publishing Events (Node.js)

```typescript
import amqp from 'amqplib';

const connection = await amqp.connect(process.env.RABBITMQ_URL);
const channel = await connection.createChannel();

const event = {
  id: generateId(),
  type: 'user.registered',
  source: 'auth-service',
  timestamp: new Date(),
  correlationId: getCorrelationId(),
  payload: { userId: user.id, email: user.email },
  metadata: { version: '1.0', retryCount: 0 }
};

channel.publish(
  'user.events',
  'user.registered',
  Buffer.from(JSON.stringify(event)),
  { persistent: true, contentType: 'application/json' }
);
```

## Consuming Events (Node.js)

```typescript
import amqp from 'amqplib';

const connection = await amqp.connect(process.env.RABBITMQ_URL);
const channel = await connection.createChannel();

// Create queue with DLQ
await channel.assertQueue('my-service.user.events', {
  durable: true,
  arguments: {
    'x-dead-letter-exchange': 'dlx',
    'x-dead-letter-routing-key': 'user.events',
    'x-message-ttl': 86400000
  }
});

// Bind to exchange
await channel.bindQueue('my-service.user.events', 'user.events', 'user.#');

// Consume messages
await channel.consume('my-service.user.events', async (msg) => {
  if (!msg) return;
  
  try {
    const event = JSON.parse(msg.content.toString());
    await handleEvent(event);
    channel.ack(msg);
  } catch (error) {
    console.error('Error processing event:', error);
    channel.nack(msg, false, false); // Send to DLQ
  }
});
```

## Monitoring Commands

```bash
# Check RabbitMQ health
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics ping

# List exchanges
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS list exchanges

# List queues
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS list queues

# Check queue depth
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS list queues name messages

# Check dead letter queues
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS list queues | grep dlq
```

## Troubleshooting

### Pod not starting

```bash
kubectl describe pod -n verifywise rabbitmq-0
kubectl logs -n verifywise rabbitmq-0
```

### Connection refused

```bash
kubectl get svc -n verifywise rabbitmq
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise -- \
  nc -zv rabbitmq.verifywise.svc.cluster.local 5672
```

### Messages not delivered

```bash
# Check bindings
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS list bindings

# Check queue status
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS show queue name=QUEUE_NAME
```

## Prometheus Metrics

Available at: `http://rabbitmq.verifywise.svc.cluster.local:15692/metrics`

Key metrics:
- `rabbitmq_queue_messages` - Queue depth
- `rabbitmq_queue_messages_ready` - Messages ready
- `rabbitmq_connections` - Active connections
- `rabbitmq_channel_consumers` - Active consumers

## Scaling

```bash
# Scale to 3 replicas
kubectl scale statefulset rabbitmq -n verifywise --replicas=3

# Check cluster status
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqctl cluster_status
```

## Backup

```bash
# Export definitions
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u USER -p PASS export definitions.json

# Copy to local
kubectl cp verifywise/rabbitmq-0:definitions.json ./rabbitmq-backup.json
```

## Full Documentation

- [Event Bus README](infrastructure/EVENT_BUS_README.md)
- [Deployment Guide](EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Implementation Summary](TASK_3_IMPLEMENTATION_SUMMARY.md)
