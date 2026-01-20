# Risk Service

Risk Management Microservice for VerifyWise platform.

## Overview

The Risk Service is responsible for managing AI project risks, vendor risks, risk assessments, and risk mitigation strategies. It integrates with external risk repositories (MIT and IBM) and provides comprehensive risk management capabilities.

## Features

- **Risk Management**: Identify, assess, and track AI project risks
- **Vendor Risk Management**: Manage vendor relationships and assess vendor-related risks
- **Risk Scoring**: Calculate risk scores based on severity and likelihood
- **Risk Mitigation**: Track mitigation strategies and their effectiveness
- **External Integration**: Sync risk data from MIT and IBM AI risk repositories
- **Event-Driven**: Publish and consume events for cross-service communication
- **Service Discovery**: Register with Consul for service discovery
- **Distributed Tracing**: Jaeger integration for request tracing
- **Metrics**: Prometheus metrics for monitoring

## Architecture

### Technology Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Sequelize ORM
- **Event Bus**: RabbitMQ
- **Service Registry**: Consul
- **Cache**: Redis
- **Monitoring**: Prometheus + Jaeger
- **Logging**: Winston

### Directory Structure

```
risk-service/
├── src/
│   ├── config/           # Configuration files
│   ├── controllers/      # Request handlers
│   ├── middleware/       # Express middleware
│   ├── models/          # Database models
│   ├── repositories/    # Data access layer
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   ├── types/           # TypeScript type definitions
│   ├── utils/           # Utility functions
│   ├── __tests__/       # Test files
│   └── index.ts         # Application entry point
├── migrations/          # Database migrations
├── scripts/            # Utility scripts
├── k8s/               # Kubernetes manifests
├── .env.example       # Environment variables template
├── Dockerfile         # Docker configuration
├── package.json       # Dependencies
└── tsconfig.json      # TypeScript configuration
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- RabbitMQ 3.12+
- Redis 7+
- Consul 1.16+ (for service registry)

### Installation

1. Clone the repository and navigate to the service directory:
```bash
cd verifywise-develop/services/risk-service
```

2. Install dependencies:
```bash
npm install
```

3. Copy the environment file and configure:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Set up the database:
```bash
npm run migrate
```

### Development

Start the development server with hot reload:
```bash
npm run dev
```

The service will be available at `http://localhost:3003`

### Building

Build the TypeScript code:
```bash
npm run build
```

### Running in Production

```bash
npm start
```

## API Endpoints

### Health Checks

- `GET /health` - Service health check
- `GET /ready` - Service readiness check

### Risk Management

- `GET /api/risks` - List all risks (with filters)
- `POST /api/risks` - Create a new risk
- `GET /api/risks/:id` - Get risk details
- `PUT /api/risks/:id` - Update a risk
- `DELETE /api/risks/:id` - Delete a risk
- `GET /api/risks/high-priority` - Get high priority risks
- `GET /api/risks/statistics` - Get risk statistics
- `GET /api/risks/entity/:type/:id` - Get risks by entity

### Vendor Management

- `GET /api/vendors` - List all vendors (with filters)
- `POST /api/vendors` - Create a new vendor
- `GET /api/vendors/:id` - Get vendor details
- `PUT /api/vendors/:id` - Update a vendor
- `DELETE /api/vendors/:id` - Delete a vendor
- `GET /api/vendors/:id/risks` - Get vendor risks
- `POST /api/vendors/:id/risks` - Add risk to vendor
- `PUT /api/vendors/:id/risks/:riskId` - Update vendor risk assessment
- `DELETE /api/vendors/:id/risks/:riskId` - Remove risk from vendor
- `GET /api/vendors/statistics` - Get vendor statistics

### Risk Mitigation

- `GET /api/mitigations` - List all mitigations (with filters)
- `POST /api/mitigations` - Create mitigation strategy
- `GET /api/mitigations/:id` - Get mitigation details
- `PUT /api/mitigations/:id` - Update mitigation
- `DELETE /api/mitigations/:id` - Delete mitigation
- `GET /api/mitigations/risk/:riskId` - Get mitigations by risk
- `GET /api/mitigations/assignee/:assigneeId` - Get mitigations by assignee
- `POST /api/mitigations/:id/measure` - Measure mitigation effectiveness
- `GET /api/mitigations/statistics` - Get mitigation statistics

### External Risk Repositories

- `GET /api/external-risks` - Fetch external risks from MIT/IBM
- `GET /api/external-risks/search` - Search external risks by keyword
- `POST /api/external-risks/import` - Import external risk
- `POST /api/external-risks/sync` - Sync multiple external risks

## Events

### Published Events

- `risk.identified` - When a new risk is identified
- `risk.assessed` - When a risk assessment is completed
- `risk.mitigated` - When a risk mitigation is implemented
- `risk.escalated` - When a risk is escalated
- `vendor.added` - When a new vendor is added
- `vendor.risk_identified` - When a vendor risk is identified

### Consumed Events

- `project.created` - Trigger initial risk assessment for new projects
- `model.registered` - Assess risks for newly registered models
- `assessment.completed` - Identify compliance-related risks

## Database Schema

### Tables

- `risks` - Core risk information with automatic scoring
- `vendors` - Vendor information with contact details
- `vendor_risks` - Vendor-risk associations with assessment notes
- `risk_mitigations` - Mitigation strategies with effectiveness tracking
- `risk_assessments` - Risk assessment history and analysis

## Configuration

Configuration is managed through environment variables. See `.env.example` for all available options.

Key configuration areas:
- Database connection
- Service registry (Consul)
- Event bus (RabbitMQ)
- External risk repositories
- Monitoring and logging

## Testing

Run tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Deployment

### Docker

Build the Docker image:
```bash
docker build -t verifywise/risk-service:latest .
```

Run the container:
```bash
docker run -p 3003:3003 --env-file .env verifywise/risk-service:latest
```

### Kubernetes

Deploy to Kubernetes:
```bash
kubectl apply -f k8s/
```

## Monitoring

### Metrics

Prometheus metrics are exposed at `/metrics` endpoint.

Key metrics:
- HTTP request rate and duration
- Database connection pool status
- Event bus message rate
- Cache hit/miss ratio

### Logging

Structured JSON logs are written to stdout/stderr and can be collected by your logging infrastructure.

Log levels: `error`, `warn`, `info`, `debug`

### Tracing

Distributed tracing is enabled via Jaeger. Traces include:
- HTTP requests
- Database queries
- Event publishing/consumption
- External API calls

## Development Guidelines

### Code Style

- Follow TypeScript best practices
- Use ESLint for linting: `npm run lint`
- Use Prettier for formatting: `npm run format`
- Write tests for all business logic

### Commit Messages

Follow conventional commits format:
- `feat:` - New features
- `fix:` - Bug fixes
- `docs:` - Documentation changes
- `refactor:` - Code refactoring
- `test:` - Test additions/changes

## Troubleshooting

### Common Issues

1. **Database connection fails**
   - Check PostgreSQL is running
   - Verify database credentials in `.env`
   - Ensure database exists

2. **Service registry connection fails**
   - Check Consul is running
   - Verify Consul host/port in `.env`

3. **Event bus connection fails**
   - Check RabbitMQ is running
   - Verify RabbitMQ credentials in `.env`

## Contributing

1. Create a feature branch
2. Make your changes
3. Write/update tests
4. Run linting and tests
5. Submit a pull request

## License

ISC

## Support

For issues and questions, please contact the VerifyWise development team.
