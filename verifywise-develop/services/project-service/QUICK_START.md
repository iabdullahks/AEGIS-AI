# Project Service - Quick Start Guide

## Installation

```bash
cd verifywise-develop/services/project-service
npm install
```

## Configuration

```bash
cp .env.example .env
```

Edit `.env` with your settings:
- Database connection
- RabbitMQ URL
- Consul settings
- Port and environment

## Development

```bash
# Start with hot reload
npm run dev

# Build TypeScript
npm run build

# Run production
npm start
```

## Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# With coverage
npm test -- --coverage
```

## Code Quality

```bash
# Check linting
npm run lint

# Fix linting issues
npm run lint:fix
```

## Docker

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f project-service

# Stop services
docker-compose down
```

## Health Check

```bash
curl http://localhost:3003/health
```

## Project Structure

```
src/
├── config/         # Configuration
├── controllers/    # Request handlers
├── services/       # Business logic
├── repositories/   # Data access
├── models/         # Database models
├── routes/         # API routes
├── types/          # TypeScript types
├── middleware/     # Express middleware
├── utils/          # Utilities
└── index.ts        # Entry point
```

## Key Files

- `src/index.ts` - Express app setup
- `src/config/index.ts` - Configuration
- `src/utils/logger.ts` - Logging
- `src/middleware/errorHandler.ts` - Error handling

## Next Steps

1. Implement database models (Task 57.1)
2. Create project management endpoints (Task 57.2)
3. Implement assessment management (Task 57.4)
4. Add task management (Task 57.6)
5. Integrate event publishing (Task 58)

## Ports

- Service: 3003
- PostgreSQL: 5435
- RabbitMQ: 5672, 15672
- Consul: 8500

## Documentation

- `README.md` - Full documentation
- `SETUP_COMPLETE.md` - Setup details
- `TASK_56_IMPLEMENTATION_SUMMARY.md` - Implementation summary
