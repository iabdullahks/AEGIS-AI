# Event Publishing in Auth Service

## Overview

The Auth Service publishes domain events to the RabbitMQ event bus to notify other microservices about important state changes. This enables asynchronous, event-driven communication between services.

## Published Events

### 1. user.registered

Published when a new user successfully registers.

**Payload:**
```typescript
{
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}
```

**Example:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "type": "user.registered",
  "source": "auth-service",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "correlationId": "abc123",
  "payload": {
    "userId": "user-123",
    "email": "john.doe@example.com",
    "firstName": "John",
    "lastName": "Doe"
  },
  "metadata": {
    "userId": "user-123",
    "version": "1.0",
    "retryCount": 0
  }
}
```

### 2. user.logged_in

Published when a user successfully logs in.

**Payload:**
```typescript
{
  userId: string;
  email: string;
  loginTime: Date;
  ipAddress?: string;
}
```

### 3. user.updated

Published when a user's profile is updated.

**Payload:**
```typescript
{
  userId: string;
  email: string;
  changes: Record<string, any>;
}
```

**Example:**
```json
{
  "userId": "user-123",
  "email": "john.doe@example.com",
  "changes": {
    "firstName": {
      "old": "John",
      "new": "Jonathan"
    },
    "status": {
      "old": "active",
      "new": "inactive"
    }
  }
}
```

### 4. user.deleted

Published when a user is deleted from the system.

**Payload:**
```typescript
{
  userId: string;
  email: string;
  deletedAt: Date;
}
```

### 5. role.assigned

Published when a role is assigned to a user.

**Payload:**
```typescript
{
  userId: string;
  roleId: string;
  roleName: string;
  assignedBy: string;
  assignedAt: Date;
}
```

## Event Structure

All events follow the DomainEvent structure:

```typescript
interface DomainEvent<T> {
  id: string;                    // Unique event ID (UUID)
  type: string;                  // Event type (e.g., "user.registered")
  source: string;                // Source service ("auth-service")
  timestamp: Date;               // When the event occurred
  correlationId: string;         // For distributed tracing
  payload: T;                    // Event-specific data
  metadata: EventMetadata;       // Additional metadata
}

interface EventMetadata {
  userId?: string;               // User who triggered the event
  tenantId?: string;             // Tenant ID (for multi-tenancy)
  version: string;               // Event schema version
  retryCount: number;            // Number of retry attempts
}
```

## Configuration

Event publishing is controlled by environment variables:

```bash
# Enable/disable event bus
EVENT_BUS_ENABLED=true

# RabbitMQ connection URL
EVENT_BUS_URL=amqp://localhost:5672
```

When `EVENT_BUS_ENABLED=false`, events are logged but not published.

## RabbitMQ Exchange

Events are published to the `user.events` topic exchange with the event type as the routing key.

**Exchange Configuration:**
- Name: `user.events`
- Type: `topic`
- Durable: `true`

**Routing Keys:**
- `user.registered`
- `user.logged_in`
- `user.logged_out`
- `user.updated`
- `user.deleted`
- `role.assigned`
- `role.revoked`

## Subscribing to Events

Other services can subscribe to these events by:

1. Creating a queue bound to the `user.events` exchange
2. Binding with appropriate routing key patterns (e.g., `user.*` for all user events)
3. Consuming messages from the queue

**Example (Node.js):**
```typescript
const channel = await connection.createChannel();

// Create queue
await channel.assertQueue('notification-service-queue', { durable: true });

// Bind to exchange with routing pattern
await channel.bindQueue(
  'notification-service-queue',
  'user.events',
  'user.registered'
);

// Consume messages
channel.consume('notification-service-queue', async (msg) => {
  if (msg) {
    const event = JSON.parse(msg.content.toString());
    console.log('Received event:', event);
    
    // Process event
    await handleUserRegistered(event.payload);
    
    // Acknowledge message
    channel.ack(msg);
  }
});
```

## Error Handling

The event publisher includes:

- **Automatic reconnection**: Reconnects to RabbitMQ if connection is lost
- **Graceful degradation**: Logs warnings if event bus is unavailable
- **Connection monitoring**: Tracks connection state and attempts reconnection

## Testing

To test event publishing locally:

1. Start RabbitMQ:
```bash
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3.12-management-alpine
```

2. Access RabbitMQ Management UI:
```
http://localhost:15672
Username: guest
Password: guest
```

3. Register a user and check the `user.events` exchange for published messages

## Monitoring

Monitor event publishing through:

1. **Application logs**: Check for event publishing success/failure
2. **RabbitMQ Management UI**: View exchange, queue, and message statistics
3. **Prometheus metrics**: (Future) Track event publishing rates and errors

## Best Practices

1. **Idempotency**: Consumers should handle duplicate events gracefully
2. **Event versioning**: Include version in metadata for schema evolution
3. **Correlation IDs**: Use for distributed tracing across services
4. **Error handling**: Implement dead letter queues for failed event processing
5. **Monitoring**: Track event publishing and consumption metrics

## Related Documentation

- [Microservices Architecture Design](../../../.kiro/specs/microservices-architecture/design.md)
- [Event Bus Deployment Guide](../../../kubernetes/microservices/EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [RabbitMQ Setup](../../../kubernetes/microservices/infrastructure/event-bus-rabbitmq.yaml)
