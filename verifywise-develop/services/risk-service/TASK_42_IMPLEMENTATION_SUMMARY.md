# Task 42: Event Publishing and Consumption - Implementation Summary

## Overview

This document summarizes the implementation of event publishing and consumption for the Risk Service, enabling asynchronous communication with other microservices through the event bus (RabbitMQ).

## Implementation Date

January 16, 2026

## Components Implemented

### 1. Event Publisher (`src/utils/eventPublisher.ts`)

**Purpose**: Publishes domain events to the RabbitMQ event bus

**Features**:
- Connects to RabbitMQ using configuration from `config.eventBus`
- Publishes events to the `verifywise.events` topic exchange
- Generates unique event IDs and correlation IDs for tracing
- Handles connection errors and automatic reconnection
- Provides connection status checking

**Events Published**:
- `risk.identified` - When a new risk is created
- `risk.assessed` - When a risk status changes to ASSESSED
- `risk.mitigated` - When a risk status changes to MITIGATED
- `risk.escalated` - When a risk severity increases to HIGH or CRITICAL
- `vendor.added` - When a new vendor is created
- `vendor.risk_identified` - When a risk is associated with a vendor

### 2. Event Subscriber (`src/utils/eventSubscriber.ts`)

**Purpose**: Subscribes to domain events from other microservices

**Features**:
- Connects to RabbitMQ and creates service-specific queue (`risk-service.events`)
- Subscribes to relevant event patterns using topic-based routing
- Implements dead letter queue (DLQ) for failed message handling
- Automatic retry logic with exponential backoff (max 3 retries)
- Automatic reconnection on connection failures
- Processes one message at a time (prefetch = 1)

**Events Subscribed To**:
- `project.created` - From Project Service - triggers initial project risk assessment
- `model.registered` - From Model Service - triggers initial model risk assessment
- `assessment.completed` - From Project Service - identifies compliance risks

### 3. Event Handler Service (`src/services/EventHandlerService.ts`)

**Purpose**: Handles incoming events and performs appropriate business logic

**Event Handlers**:

#### `handleProjectCreated`
- Creates initial project risks when a new project is created
- Adds generic project scope risk
- Adds compliance-specific risks based on project frameworks
- Publishes `risk.identified` events for each created risk

#### `handleModelRegistered`
- Creates initial model risks when a new model is registered
- Adds model performance risk
- Adds bias and fairness risk
- Adds training data quality risk (if training data specified)
- Publishes `risk.identified` events for each created risk

#### `handleAssessmentCompleted`
- Processes assessment results to identify compliance risks
- Creates risks from explicitly identified risks in assessment
- Analyzes assessment questions for high-risk answers
- Creates risks for questions with low scores or high risk levels
- Publishes `risk.identified` events for each created risk

### 4. Updated Services

#### Risk Service (`src/services/RiskService.ts`)

**Event Publishing Added**:
- `createRisk()` - Publishes `risk.identified` event
- `updateRisk()` - Publishes:
  - `risk.assessed` when status changes to ASSESSED
  - `risk.mitigated` when status changes to MITIGATED
  - `risk.escalated` when severity increases to HIGH or CRITICAL

#### Vendor Service (`src/services/VendorService.ts`)

**Event Publishing Added**:
- `createVendor()` - Publishes `vendor.added` event
- `addRiskToVendor()` - Publishes `vendor.risk_identified` event

### 5. Main Application (`src/index.ts`)

**Updates**:
- Initializes event publisher on startup
- Initializes event subscriber and subscribes to events
- Includes event bus connection status in health check endpoint
- Gracefully closes event bus connections on shutdown

## Event Schemas

### Published Events

#### risk.identified
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  likelihood: string;
  riskScore: number;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  ownerId: string;
}
```

#### risk.assessed
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  likelihood: string;
  riskScore: number;
  status: string;
  relatedEntityType: string;
  relatedEntityId: string;
  ownerId: string;
}
```

#### risk.mitigated
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  riskScore: number;
  status: string;
  relatedEntityType: string;
  relatedEntityId: string;
  ownerId: string;
}
```

#### risk.escalated
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  previousSeverity: string;
  newSeverity: string;
  riskScore: number;
  relatedEntityType: string;
  relatedEntityId: string;
  ownerId: string;
}
```

#### vendor.added
```typescript
{
  vendorId: string;
  name: string;
  description: string;
  riskLevel: string;
  complianceStatus: string;
  contactInfo: object;
}
```

#### vendor.risk_identified
```typescript
{
  vendorId: string;
  vendorName: string;
  riskId: string;
  riskTitle: string;
  riskSeverity: string;
  riskScore: number;
  vendorRiskLevel: string;
  assessmentNotes?: string;
}
```

### Consumed Events

#### project.created
```typescript
{
  projectId: string;
  name: string;
  description?: string;
  ownerId: string;
  complianceFrameworks?: string[];
  startDate?: string;
  endDate?: string;
}
```

#### model.registered
```typescript
{
  modelId: string;
  name: string;
  description?: string;
  type: string;
  framework?: string;
  version?: string;
  ownerId: string;
  projectId?: string;
  trainingData?: string;
  parameters?: object;
}
```

#### assessment.completed
```typescript
{
  assessmentId: string;
  projectId: string;
  framework: string;
  status: string;
  completionPercentage: number;
  questions?: Array<{
    id: string;
    question: string;
    answer?: string;
    score?: number;
    riskLevel?: string;
  }>;
  identifiedRisks?: Array<{
    title: string;
    description: string;
    category: string;
    severity: string;
  }>;
}
```

## Configuration

The event bus configuration is defined in `src/config/index.ts`:

```typescript
eventBus: {
  host: process.env.RABBITMQ_HOST || 'localhost',
  port: parseInt(process.env.RABBITMQ_PORT || '5672', 10),
  user: process.env.RABBITMQ_USER || 'guest',
  password: process.env.RABBITMQ_PASSWORD || 'guest',
  vhost: process.env.RABBITMQ_VHOST || '/',
  exchange: process.env.RABBITMQ_EXCHANGE || 'verifywise.events',
}
```

## Environment Variables

Add these to your `.env` file:

```bash
# RabbitMQ Configuration
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/
RABBITMQ_EXCHANGE=verifywise.events
```

## Error Handling

### Retry Logic
- Failed messages are retried up to 3 times
- Uses message headers to track retry count
- After max retries, messages are sent to dead letter queue

### Dead Letter Queue
- Exchange: `verifywise.events.dlx`
- Queue: `risk-service.events.dlq`
- Routing key: `risk-service.dead`

### Reconnection
- Automatic reconnection on connection failures
- Max 10 reconnection attempts
- 5-second delay between attempts
- Exponential backoff for retries

## Testing

### Manual Testing

1. **Start RabbitMQ**:
```bash
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

2. **Start Risk Service**:
```bash
npm run dev
```

3. **Publish Test Events**:
Use RabbitMQ Management UI (http://localhost:15672) or create test scripts to publish events.

4. **Monitor Logs**:
Check service logs for event processing:
```bash
# Look for:
# - "Event published: <event-type>"
# - "Received event"
# - "Event processed successfully"
```

### Integration Testing

Create integration tests to verify:
- Event publishing on risk creation/update
- Event consumption and handler execution
- Automatic risk creation from project/model events
- Dead letter queue handling for failed messages

## Monitoring

### Health Check
The `/health` endpoint now includes event bus connection status:

```bash
curl http://localhost:3003/health
```

Response:
```json
{
  "status": "healthy",
  "service": "risk-service",
  "timestamp": "2026-01-16T...",
  "eventBus": true
}
```

### Logs
Monitor these log messages:
- `Event publisher connected to RabbitMQ`
- `Event subscriber connected to RabbitMQ`
- `Subscribed to event pattern: <pattern>`
- `Event published: <event-type>`
- `Received event`
- `Event processed successfully`
- `Error processing event` (indicates failures)

### RabbitMQ Management UI
Access at http://localhost:15672 (default credentials: guest/guest)
- Monitor queue depth
- Check message rates
- View dead letter queue
- Inspect message details

## Dependencies

The following npm packages are required (already in package.json):
- `amqplib` - RabbitMQ client library
- `@types/amqplib` - TypeScript types for amqplib

## Next Steps

1. **Deploy to Kubernetes**: Update deployment manifests to include RabbitMQ connection
2. **Add Metrics**: Implement Prometheus metrics for event publishing/consumption
3. **Add Tracing**: Integrate distributed tracing for event flows
4. **Write Tests**: Create unit and integration tests for event handlers
5. **Document Events**: Create comprehensive event catalog documentation

## Requirements Validated

This implementation satisfies the following requirements from the design document:

- **Requirement 3.3**: Event publishing for state changes
- **Requirement 3.4**: Event consumption with reliable delivery
- **Requirement 8.1**: Distributed tracing support (correlation IDs)
- **Requirement 8.3**: Structured logging for events
- **Requirement 11.1**: Retry logic for failed event processing
- **Requirement 11.2**: Dead letter queue for unprocessable messages

## Files Created/Modified

### Created:
- `src/utils/eventPublisher.ts`
- `src/utils/eventSubscriber.ts`
- `src/services/EventHandlerService.ts`
- `TASK_42_IMPLEMENTATION_SUMMARY.md`

### Modified:
- `src/services/RiskService.ts`
- `src/services/VendorService.ts`
- `src/index.ts`

## Conclusion

The Risk Service now has full event publishing and consumption capabilities, enabling it to:
- Notify other services of risk-related changes
- Automatically assess risks when projects and models are created
- Identify compliance risks from assessment results
- Maintain eventual consistency across the microservices architecture

The implementation follows best practices for event-driven architecture including:
- Reliable message delivery with retries
- Dead letter queue for failed messages
- Automatic reconnection on failures
- Structured logging and correlation IDs
- Graceful shutdown handling
