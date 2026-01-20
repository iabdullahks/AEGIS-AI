# Reporting Service

The Reporting Service is a microservice responsible for generating reports, managing dashboards, and providing analytics for the VerifyWise platform. It aggregates data from multiple services to provide comprehensive reporting capabilities.

## Features

- **Dashboard Data Aggregation**: Collects and aggregates data from multiple microservices
- **Report Generation**: Generates PDF and DOCX reports using customizable templates
- **Analytics and Metrics**: Calculates and provides analytics data and metrics
- **Activity Logging**: Maintains audit trails and activity logs across all services
- **Custom Dashboards**: Supports custom dashboard configurations
- **Executive and Operational Views**: Provides different dashboard views for different user roles

## Technology Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Sequelize ORM
- **Document Generation**: 
  - PDF: jsPDF and Puppeteer
  - DOCX: docx library
- **Event Bus**: RabbitMQ (AMQP)
- **Service Discovery**: Consul
- **Monitoring**: Prometheus metrics
- **Logging**: Winston

## API Endpoints

### Dashboard Endpoints
- `GET /api/dashboard/executive` - Executive dashboard data
- `GET /api/dashboard/operational` - Operational dashboard data
- `GET /api/dashboard/custom/:id` - Custom dashboard data

### Report Endpoints
- `GET /api/reports` - List all reports
- `POST /api/reports` - Generate a new report
- `GET /api/reports/:id` - Get report details
- `GET /api/reports/:id/download` - Download report file

### Template Endpoints
- `GET /api/report-templates` - List report templates
- `GET /api/report-templates/:id` - Get template details

### Activity Log Endpoints
- `GET /api/activity-logs` - Get activity logs
- `GET /api/activity-logs/:entityType/:entityId` - Get logs for specific entity

### Metrics Endpoints
- `GET /api/metrics/summary` - Get metrics summary
- `GET /api/metrics/:type` - Get specific metric type

## Environment Variables

See `.env.example` for all required environment variables.

## Development

### Prerequisites
- Node.js 18+
- PostgreSQL 13+
- RabbitMQ
- Consul (for service discovery)

### Setup
1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy environment file:
   ```bash
   cp .env.example .env
   ```

3. Update environment variables in `.env`

4. Run database migrations:
   ```bash
   npm run migrate
   ```

5. Start development server:
   ```bash
   npm run dev
   ```

### Testing
```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Building
```bash
# Build for production
npm run build

# Start production server
npm start
```

## Docker

Build and run with Docker:

```bash
# Build image
docker build -t reporting-service .

# Run container
docker run -p 3008:3008 --env-file .env reporting-service
```

## Kubernetes Deployment

Deploy to Kubernetes:

```bash
kubectl apply -f k8s/
```

## Service Integration

The Reporting Service integrates with:
- **Auth Service**: User authentication and authorization
- **Project Service**: Project and assessment data
- **Risk Service**: Risk management data
- **Model Service**: AI model data
- **Policy Service**: Policy and compliance data
- **Evaluation Service**: Evaluation results
- **Notification Service**: Notification logs

## Event Subscriptions

The service subscribes to events from all other services for:
- Activity logging
- Metrics calculation
- Dashboard data updates
- Report triggers

### Event Processing

The Reporting Service subscribes to all events from all microservices to:

1. **Store Activity Logs**: Every event is stored as an activity log entry for audit purposes
2. **Update Metrics**: Events trigger metric updates for real-time analytics
3. **Invalidate Cache**: Dashboard caches are invalidated when relevant events occur

### Supported Events

The service subscribes to events from all microservices:

- **Auth Service**: user.registered, user.logged_in, user.updated, user.deleted, role.assigned
- **Project Service**: project.created, project.updated, assessment.completed, task.assigned
- **Risk Service**: risk.identified, risk.assessed, risk.mitigated, risk.escalated
- **Model Service**: model.registered, model.deployed, model.retired
- **Policy Service**: policy.created, policy.published, policy.acknowledged
- **Evaluation Service**: evaluation.started, evaluation.completed, evaluation.failed
- **Notification Service**: notification.sent, notification.failed, webhook.triggered

### Event Flow

```
Event Bus (RabbitMQ) → Event Subscriber → Event Handler Service
                                              ↓
                                    ┌─────────────────┐
                                    │                 │
                                    ▼                 ▼
                            Activity Log Service   Metrics Service
                                    │                 │
                                    ▼                 ▼
                                Database          Dashboard Cache
                                                  Invalidation
```

### Testing Event Subscription

Test the event subscription functionality:

```bash
npm run test:events
```

This will:
1. Connect to the event bus
2. Process a mock event
3. Test activity logging, metrics updates, and cache invalidation
4. Display subscription statistics

## Health Checks

- Health endpoint: `GET /health`
- Metrics endpoint: `GET /metrics` (Prometheus format)

## Contributing

1. Follow the existing code structure and patterns
2. Write tests for new functionality
3. Update documentation as needed
4. Follow TypeScript and ESLint conventions