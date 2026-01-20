# Auth Service

Authentication and Authorization Microservice for VerifyWise platform.

## Overview

The Auth Service is responsible for:
- User authentication (login, registration, password reset)
- JWT token generation and validation
- OAuth2 integration (Google, Microsoft Entra ID)
- User management (CRUD operations)
- Role-based access control (RBAC)
- Session management

## Technology Stack

- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Sequelize ORM
- **Authentication**: JWT, bcrypt
- **OAuth2**: Google OAuth2, Microsoft Entra ID

## Project Structure

```
auth-service/
├── src/
│   ├── config/           # Configuration files
│   │   ├── index.ts      # Main configuration
│   │   └── database.ts   # Database configuration
│   ├── controllers/      # Request handlers
│   ├── services/         # Business logic
│   ├── repositories/     # Data access layer
│   ├── models/           # Sequelize models
│   ├── routes/           # API routes
│   ├── middleware/       # Express middleware
│   ├── types/            # TypeScript type definitions
│   ├── utils/            # Utility functions
│   │   └── logger.ts     # Winston logger
│   ├── app.ts            # Express app setup
│   └── index.ts          # Entry point
├── logs/                 # Log files
├── dist/                 # Compiled JavaScript
├── .env.example          # Environment variables template
├── package.json          # Dependencies
├── tsconfig.json         # TypeScript configuration
├── jest.config.js        # Jest configuration
└── README.md             # This file
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Redis (optional, for caching)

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

3. Set up the database:

**Option A: Automated Setup (Recommended)**
```bash
npm run db:setup
```

**Option B: Docker Compose (Easiest for Development)**
```bash
# Start PostgreSQL with Docker
docker-compose -f docker-compose.db.yml up -d

# Run migrations
npm run migrate
```

**Option C: Manual Setup**
```bash
# Create database
createdb auth_db

# Run migrations
npm run migrate
```

See [DATABASE_SETUP.md](./DATABASE_SETUP.md) for detailed instructions.

### Development

Run in development mode with hot reload:
```bash
npm run dev
```

### Build

Compile TypeScript to JavaScript:
```bash
npm run build
```

### Production

Run the compiled application:
```bash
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

Run ESLint:
```bash
npm run lint
```

Format code with Prettier:
```bash
npm run format
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login with email and password
- `POST /api/auth/logout` - Logout user
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password with token

### OAuth2
- `POST /api/auth/oauth/google` - Google OAuth2 authentication
- `POST /api/auth/oauth/microsoft` - Microsoft OAuth2 authentication

### User Management
- `GET /api/users` - Get all users (admin only)
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user
- `GET /api/users/:id/roles` - Get user roles
- `PUT /api/users/:id/roles` - Update user roles

### Health Checks
- `GET /health` - Health check endpoint
- `GET /ready` - Readiness check endpoint

## Environment Variables

See `.env.example` for all available configuration options.

Key variables:
- `PORT` - Server port (default: 3001)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` - Database configuration
- `JWT_SECRET` - Secret key for JWT signing
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` - Google OAuth2 credentials
- `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` - Microsoft OAuth2 credentials

## Events Published

The Auth Service publishes the following events to the event bus:
- `user.registered` - When a new user registers
- `user.logged_in` - When a user logs in
- `user.logged_out` - When a user logs out
- `user.updated` - When user information is updated
- `user.deleted` - When a user is deleted
- `role.assigned` - When a role is assigned to a user
- `role.revoked` - When a role is revoked from a user

## Integration

### Service Registry
The service automatically registers with Consul when `SERVICE_REGISTRY_ENABLED=true`.

### Configuration Service
The service retrieves configuration from Spring Cloud Config when `CONFIG_SERVICE_ENABLED=true`.

### Event Bus
The service publishes events to RabbitMQ when `EVENT_BUS_ENABLED=true`.

## Docker

Build Docker image:
```bash
docker build -t auth-service:latest .
```

Run with Docker:
```bash
docker run -p 3001:3001 --env-file .env auth-service:latest
```

## Kubernetes Deployment

### Quick Deploy

```bash
# Build and push Docker image
./scripts/build-and-push.sh

# Deploy to Kubernetes
./scripts/deploy-k8s.sh
```

### Windows

```bash
# Build and push Docker image
scripts\build-and-push.bat

# Deploy to Kubernetes
scripts\deploy-k8s.bat
```

### Custom Deployment

```bash
# Deploy to specific namespace
NAMESPACE=production ./scripts/deploy-k8s.sh

# Deploy with custom registry
DOCKER_REGISTRY=myregistry.com VERSION=1.0.0 ./scripts/build-and-push.sh
```

### Verification

```bash
# Check deployment status
kubectl get all -n verifywise-services -l app=auth-service

# View logs
kubectl logs -f deployment/auth-service -n verifywise-services

# Test health endpoint
kubectl port-forward service/auth-service 3001:3001 -n verifywise-services
curl http://localhost:3001/health
```

For detailed deployment instructions, see:
- [Deployment Guide](./DEPLOYMENT_GUIDE.md)
- [Kubernetes Quick Reference](./KUBERNETES_QUICK_REFERENCE.md)

## License

ISC
