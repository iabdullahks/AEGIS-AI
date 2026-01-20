# Risk Service - Quick Start Guide

## Prerequisites

- Node.js 18+
- Docker and Docker Compose
- PostgreSQL 14+ (or use Docker Compose)
- RabbitMQ 3.12+ (or use Docker Compose)
- Redis 7+ (or use Docker Compose)

## Installation

### 1. Install Dependencies

```bash
cd verifywise-develop/services/risk-service
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your configuration. For local development, the defaults should work with Docker Compose.

### 3. Start Infrastructure

Start PostgreSQL, Redis, and RabbitMQ using Docker Compose:

```bash
docker-compose up -d
```

Verify services are running:
```bash
docker-compose ps
```

### 4. Run Database Migrations

```bash
npm run migrate
```

## Development

### Start Development Server

```bash
npm run dev
```

The service will start on `http://localhost:3003` with hot reload enabled.

### Verify Service is Running

```bash
# Health check
curl http://localhost:3003/health

# Expected response:
# {
#   "status": "healthy",
#   "service": "risk-service",
#   "timestamp": "2025-01-16T..."
# }
```

## Testing

### Run Tests

```bash
npm test
```

### Run Tests in Watch Mode

```bash
npm run test:watch
```

### Run Linting

```bash
npm run lint
```

### Format Code

```bash
npm run format
```

## Building

### Build TypeScript

```bash
npm run build
```

Output will be in the `dist/` directory.

### Run Production Build

```bash
npm start
```

## Docker

### Build Docker Image

```bash
docker build -t verifywise/risk-service:latest .
```

### Run Docker Container

```bash
docker run -p 3003:3003 --env-file .env verifywise/risk-service:latest
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build TypeScript to JavaScript |
| `npm start` | Start production server |
| `npm test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |
| `npm run migrate` | Run database migrations |

## API Endpoints

### Health Checks

- `GET /health` - Service health check
- `GET /ready` - Service readiness check

### Risk Management (Coming Soon)

- `GET /api/risks` - List all risks
- `POST /api/risks` - Create a new risk
- `GET /api/risks/:id` - Get risk details
- `PUT /api/risks/:id` - Update a risk
- `DELETE /api/risks/:id` - Delete a risk

### Vendor Management (Coming Soon)

- `GET /api/vendors` - List all vendors
- `POST /api/vendors` - Create a new vendor
- `GET /api/vendors/:id` - Get vendor details
- `PUT /api/vendors/:id` - Update a vendor
- `DELETE /api/vendors/:id` - Delete a vendor

## Environment Variables

Key environment variables (see `.env.example` for complete list):

```bash
# Server
PORT=3003
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=risk_service_db
DB_USER=postgres
DB_PASSWORD=postgres

# RabbitMQ
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
```

## Troubleshooting

### Port Already in Use

If port 3003 is already in use, change the `PORT` in `.env`:

```bash
PORT=3004
```

### Database Connection Failed

1. Check PostgreSQL is running:
```bash
docker-compose ps postgres
```

2. Check database credentials in `.env`

3. Restart PostgreSQL:
```bash
docker-compose restart postgres
```

### RabbitMQ Connection Failed

1. Check RabbitMQ is running:
```bash
docker-compose ps rabbitmq
```

2. Access RabbitMQ management UI:
```
http://localhost:15673
Username: guest
Password: guest
```

### Redis Connection Failed

1. Check Redis is running:
```bash
docker-compose ps redis
```

2. Test Redis connection:
```bash
docker-compose exec redis redis-cli ping
```

## Next Steps

1. Implement database models (Task 41.1)
2. Implement risk management endpoints (Task 41.2)
3. Implement vendor risk management (Task 41.4)
4. Add event publishing and consumption (Task 42)
5. Integrate with infrastructure services (Task 43)

## Resources

- [Full Documentation](./README.md)
- [Setup Complete Summary](./SETUP_COMPLETE.md)
- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
- [Requirements Document](../../.kiro/specs/microservices-architecture/requirements.md)

## Support

For issues or questions, contact the VerifyWise development team.
