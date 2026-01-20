# Project Service

The Project Service is a microservice responsible for managing AI projects, assessments, tasks, and compliance workflows within the VerifyWise platform.

## Overview

This service handles:
- AI project management (CRUD operations)
- Assessment management (EU AI Act, ISO 42001, NIST AI RMF, ISO 27001)
- Task management and assignment
- Project timeline and milestone tracking
- Compliance workflow management
- CE marking registry

## Technology Stack

- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL
- **Event Bus**: RabbitMQ
- **Service Registry**: Consul

## Project Structure

```
project-service/
├── src/
│   ├── config/           # Configuration files
│   ├── controllers/      # HTTP request handlers
│   ├── services/         # Business logic
│   ├── repositories/     # Data access layer
│   ├── models/           # Database models
│   ├── routes/           # Express routes
│   ├── types/            # TypeScript type definitions
│   ├── middleware/       # Express middleware
│   ├── utils/            # Utility functions
│   └── index.ts          # Application entry point
├── migrations/           # Database migrations
├── scripts/              # Utility scripts
├── package.json
├── tsconfig.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- RabbitMQ (for event bus)
- Consul (for service registry)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Copy environment configuration:
```bash
cp .env.example .env
```

3. Update `.env` with your configuration

### Development

Run in development mode with hot reload:
```bash
npm run dev
```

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

### Testing

Run tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

### Linting

```bash
npm run lint
npm run lint:fix
```

## API Endpoints

### Projects
- `GET /api/projects` - List all projects
- `POST /api/projects` - Create a new project
- `GET /api/projects/:id` - Get project by ID
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Assessments
- `GET /api/projects/:id/assessments` - List project assessments
- `POST /api/projects/:id/assessments` - Create assessment
- `GET /api/assessments/:id` - Get assessment by ID
- `PUT /api/assessments/:id` - Update assessment
- `DELETE /api/assessments/:id` - Delete assessment

### Tasks
- `GET /api/projects/:id/tasks` - List project tasks
- `POST /api/projects/:id/tasks` - Create task
- `GET /api/tasks/:id` - Get task by ID
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

## Events

### Published Events
- `project.created` - When a new project is created
- `project.updated` - When a project is updated
- `project.deleted` - When a project is deleted
- `assessment.created` - When an assessment is created
- `assessment.completed` - When an assessment is completed
- `task.created` - When a task is created
- `task.assigned` - When a task is assigned
- `task.completed` - When a task is completed

### Consumed Events
- `user.deleted` - Reassign or archive projects
- `risk.identified` - Link risks to projects

## Database

The service uses PostgreSQL with the following main tables:
- `projects` - Project information
- `assessments` - Compliance assessments
- `tasks` - Project tasks
- `milestones` - Project milestones
- `compliance_records` - Compliance tracking

### Running Migrations

```bash
npm run migrate
```

## Configuration

Configuration is managed through environment variables. See `.env.example` for all available options.

Key configuration areas:
- Server settings (port, environment)
- Database connection
- RabbitMQ connection
- Consul service registry
- Configuration service URL
- Logging level
- CORS settings

## Health Check

The service exposes a health check endpoint:

```bash
GET /health
```

Response:
```json
{
  "status": "healthy",
  "service": "project-service",
  "timestamp": "2024-01-17T12:00:00.000Z"
}
```

## Docker Support

Dockerfile will be added in subsequent tasks for containerization and Kubernetes deployment.

## Contributing

Follow the microservices architecture guidelines and ensure all changes:
1. Include appropriate tests
2. Follow TypeScript best practices
3. Update documentation
4. Pass linting checks

## License

ISC
