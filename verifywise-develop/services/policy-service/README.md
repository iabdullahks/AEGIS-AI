# Policy Service

Policy Management Microservice for VerifyWise platform.

## Overview

The Policy Service is responsible for managing AI policies, policy templates, compliance frameworks, and policy distribution workflows within the VerifyWise platform.

## Features

- Policy management (CRUD operations)
- Policy versioning and approval workflows
- Policy template library
- Compliance framework mapping (EU AI Act, ISO 42001, NIST AI RMF, ISO 27001)
- Policy distribution and acknowledgment tracking
- Risk and control mappings

## Technology Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Sequelize ORM
- **Event Bus**: RabbitMQ
- **Service Discovery**: Consul
- **Monitoring**: Prometheus + Grafana
- **Tracing**: Jaeger
- **Logging**: Winston

## Project Structure

```
policy-service/
├── src/
│   ├── config/          # Configuration files
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Express middleware
│   ├── models/          # Database models
│   ├── repositories/    # Data access layer
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   ├── types/           # TypeScript type definitions
│   ├── utils/           # Utility functions
│   ├── __tests__/       # Test files
│   └── index.ts         # Application entry point
├── migrations/          # Database migrations
├── scripts/             # Utility scripts
├── k8s/                 # Kubernetes manifests
├── Dockerfile           # Docker configuration
├── docker-compose.yml   # Local development setup
├── package.json         # Dependencies
└── tsconfig.json        # TypeScript configuration
```

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- RabbitMQ (optional, for event-driven features)
- Consul (optional, for service discovery)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Run database migrations:
```bash
npm run migrate
```

### Development

Start the service in development mode:
```bash
npm run dev
```

The service will be available at `http://localhost:3007`

### Building

Build the TypeScript code:
```bash
npm run build
```

### Running in Production

```bash
npm run build
npm start
```

## API Endpoints

### Policies
- `GET /api/policies` - List all policies
- `POST /api/policies` - Create a new policy
- `GET /api/policies/:id` - Get policy by ID
- `PUT /api/policies/:id` - Update policy
- `DELETE /api/policies/:id` - Delete policy
- `GET /api/policies/:id/versions` - Get policy versions
- `POST /api/policies/:id/versions` - Create new policy version

### Policy Templates
- `GET /api/policy-templates` - List all templates
- `GET /api/policy-templates/:id` - Get template by ID

### Compliance Frameworks
- `GET /api/compliance-frameworks` - List all frameworks
- `GET /api/compliance-frameworks/:id` - Get framework by ID
- `GET /api/policies/:id/mappings` - Get policy mappings
- `POST /api/policies/:id/mappings` - Create policy mapping

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Service port | `3007` |
| `NODE_ENV` | Environment | `development` |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `5432` |
| `DB_NAME` | Database name | `policy_service_db` |
| `DB_USER` | Database user | `postgres` |
| `DB_PASSWORD` | Database password | `postgres` |
| `RABBITMQ_HOST` | RabbitMQ host | `localhost` |
| `RABBITMQ_PORT` | RabbitMQ port | `5672` |
| `SERVICE_REGISTRY_HOST` | Consul host | `localhost` |
| `SERVICE_REGISTRY_PORT` | Consul port | `8500` |

## Testing

Run tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Docker

Build Docker image:
```bash
docker build -t policy-service:latest .
```

Run with Docker Compose:
```bash
docker-compose up
```

## Kubernetes Deployment

Deploy to Kubernetes:
```bash
kubectl apply -f k8s/
```

## Events

### Published Events
- `policy.created` - When a new policy is created
- `policy.updated` - When a policy is updated
- `policy.approved` - When a policy is approved
- `policy.published` - When a policy is published
- `policy.archived` - When a policy is archived
- `policy.acknowledged` - When a policy is acknowledged by a user

### Consumed Events
- `project.created` - To suggest relevant policies for new projects
- `assessment.completed` - To identify policy gaps

## License

ISC
