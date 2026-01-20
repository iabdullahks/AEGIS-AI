# Event Publishing and Consumption - Implementation Summary

## Task 34: Implement event publishing and consumption

**Status**: ✅ COMPLETE

## Overview

This document summarizes the implementation of event publishing and consumption for the Model Service as part of the microservices architecture migration (Task 34).

## Events Published

The Model Service publishes the following events to the `verifywise.events` exchange:

### 1. model.registered
**Published when**: A new model is created
**Location**: `ModelService.createModel()`
**Payload**:
```typescript
{
  modelId: string;
  name: string;
  type: ModelType;
  ownerId: string;
  projectId?: string;
}
```

### 2. model.updated
**Published when**: A model is updated
**Location**: `ModelService.updateModel()`
**Payload**:
```typescript
{
  modelId: string;
  changes: ModelUpdateAttributes;
  previousStatus: ModelStatus;
  newStatus: ModelStatus;
}
```

### 3. model.deployed
**Published when**: A model's status changes to DEPLOYED
**Location**: `ModelService.updateModelStatus()`
**Payload**:
```typescript
{
  modelId: string;
  name: string;
  previousStatus: ModelStatus;
  newStatus: ModelStatus.DEPLOYED;
}
```

### 4. model.retired
**Published when**: A model's status changes to RETIRED
**Location**: `ModelService.updateModelStatus()`
**Payload**:
```typescript
{
  modelId: string;
  name: string;
  previousStatus: ModelStatus;
  newStatus: ModelStatus.RETIRED;
}
```

### 5. model.version_created
**Published when**: A new model version is created
**Location**: `ModelVersionService.createVersion()`
**Payload**:
```typescript
{
  modelId: string;
  versionId: string;
  version: string;
  deploymentStatus: DeploymentStatus;
}
```

## Events Consumed

The Model Service subscribes to and handles the following events:

### 1. evaluation.completed
**Source**: Evaluation Service
**Handler**: `EventHandlerService.handleEvaluationCompleted()`
**Purpose**: Updates model metrics based on evaluation results
**Actions**:
- Verifies the model exists
- Extracts evaluation metrics (accuracy, precision, recall, F1, AUC, etc.)
- Records metrics including bias and fairness metrics
- Stores custom metrics from the evaluation

**Payload Structure**:
```typescript
{
  evaluationId: string;
  modelId: string;
  versionId?: string;
  status: 'completed' | 'failed';
  results?: {
    overallScore?: number;
    metrics?: {
      accuracy?: number;
      precision?: number;
      recall?: number;
      f1Score?: number;
      auc?: number;
      rmse?: number;
      mae?: number;
    };
    biasMetrics?: Record<string, number>;
    fairnessMetrics?: Record<string, number>;
    customMetrics?: Record<string, number>;
  };
  evaluationDate: string;
  testSuiteId?: string;
  datasetSize?: number;
  evaluationContext?: string;
}
```

### 2. risk.identified
**Source**: Risk Service
**Handler**: `EventHandlerService.handleRiskIdentified()`
**Purpose**: Links identified risks to models and updates model metadata
**Actions**:
- Verifies the risk is related to a model
- Retrieves the model
- Adds risk information to model metadata
- Calculates overall risk level based on all linked risks
- Avoids duplicate risk entries

**Payload Structure**:
```typescript
{
  riskId: string;
  title: string;
  description?: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  likelihood: 'rare' | 'unlikely' | 'possible' | 'likely' | 'almost_certain';
  riskScore: number;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  ownerId?: string;
  mitigationStrategy?: string;
}
```

## Implementation Details

### Event Publisher (`src/utils/eventPublisher.ts`)
- Connects to RabbitMQ event bus
- Publishes events to `verifywise.events` exchange with topic routing
- Includes event metadata (id, source, timestamp, correlationId)
- Ensures persistent message delivery
- Handles connection errors and reconnection

### Event Subscriber (`src/utils/eventSubscriber.ts`)
- Connects to RabbitMQ event bus
- Subscribes to relevant event patterns
- Implements dead letter queue for failed messages
- Supports automatic reconnection
- Processes messages with retry logic (max 3 retries)
- Acknowledges successful processing

### Event Handler Service (`src/services/EventHandlerService.ts`)
- Routes events to appropriate handlers
- Implements business logic for each event type
- Handles errors gracefully
- Logs all event processing activities

## Event Flow

### Publishing Flow
```
Service Operation → Event Publisher → RabbitMQ Exchange → Topic Routing → Subscribed Services
```

### Consumption Flow
```
RabbitMQ Queue → Event Subscriber → Event Handler Service → Business Logic → Database Update
```

## Configuration

Event bus configuration is managed through environment variables:
```
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/
```

## Error Handling

1. **Publishing Errors**: Logged and thrown to prevent silent failures
2. **Consumption Errors**: 
   - Retry up to 3 times with exponential backoff
   - After max retries, message sent to dead letter queue
   - All errors logged with context

3. **Dead Letter Queue**: `model-service.events.dlq`
   - Stores messages that failed processing after max retries
   - Allows manual inspection and reprocessing

## Testing

Test files have been created to validate the implementation:
- `src/__tests__/eventPublishing.test.ts` - Tests all event publishing scenarios
- `src/__tests__/eventConsumption.test.ts` - Tests all event consumption scenarios

**Note**: Integration tests require a running PostgreSQL database and RabbitMQ instance.

## Validation Requirements (Requirements 3.3, 3.4)

✅ **Requirement 3.3**: Services publish events to notify other services of state changes
- Model Service publishes 5 event types for all major state changes
- Events include complete payload with all necessary information
- Events follow the DomainEvent schema with proper metadata

✅ **Requirement 3.4**: Event Bus delivers events reliably with at-least-once delivery guarantees
- RabbitMQ configured with durable exchanges and queues
- Messages marked as persistent
- Retry logic with exponential backoff
- Dead letter queue for failed messages
- Acknowledgment only after successful processing

## Integration with Other Services

### Evaluation Service
- Publishes `evaluation.completed` events
- Model Service consumes and records metrics

### Risk Service
- Publishes `risk.identified` events
- Model Service consumes and links risks to models

### Other Services (Future)
- Can subscribe to Model Service events for their own business logic
- Examples: Notification Service, Reporting Service, Project Service

## Startup Sequence

The event subscriber is initialized during service startup:
1. Database connection established
2. Service registered with service registry
3. Configuration loaded from config service
4. **Event subscriptions initialized** ← Task 34 implementation
5. HTTP server started

## Monitoring and Observability

All event operations are logged with:
- Event ID and correlation ID
- Event type and source
- Processing time
- Success/failure status
- Error details (if applicable)

## Next Steps

1. Deploy Model Service with event publishing/consumption enabled
2. Verify events are being published to RabbitMQ
3. Verify events are being consumed from other services
4. Monitor dead letter queue for any failed messages
5. Set up alerts for event processing failures

## References

- Design Document: `.kiro/specs/microservices-architecture/design.md`
- Requirements Document: `.kiro/specs/microservices-architecture/requirements.md`
- Tasks Document: `.kiro/specs/microservices-architecture/tasks.md` (Task 34)
