# Policy Service - Quick Start Guide

## Overview
Policy Management Microservice for VerifyWise - handles AI policies, templates, compliance frameworks, and policy distribution.

## Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Docker & Docker Compose (optional)

## Quick Setup

### 1. Install Dependencies
```bash
cd verifywise-develop/services/policy-service
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your settings
```

### 3. Start Infrastructure (Docker)
```bash
docker-compose up -d
```

This starts:
- PostgreSQL on port 5437
- Redis on port 6383
- RabbitMQ on ports 5676 (AMQP) and 15676 (Management UI)

### 4. Run Migrations (when available)
```bash
npm run migrate
```

### 5. Start Development Server
```bash
npm run dev
```

Service runs on: http://localhost:3007

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start in development mode with hot reload |
| `npm run build` | Build TypeScript to JavaScript |
| `npm start` | Start production server |
| `npm test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run migrate` | Run database migrations |
| `npm run lint` | Lint code |
| `npm run format` | Format code with Prettier |

## Health Checks

### Health Endpoint
```bash
curl http://localhost:3007/health
```

### Ready Endpoint
```bash
curl http://localhost:3007/ready
```

## API Endpoints (To Be Implemented)

### Policies
- `GET /api/policies` - List policies
- `POST /api/policies` - Create policy
- `GET /api/policies/:id` - Get policy
- `PUT /api/policies/:id` - Update policy
- `DELETE /api/policies/:id` - Delete policy

### Policy Templates
- `GET /api/policy-templates` - List templates
- `GET /api/policy-templates/:id` - Get template

### Compliance Frameworks
- `GET /api/compliance-frameworks` - List frameworks
- `GET /api/compliance-frameworks/:id` - Get framework

## Environment Variables

### Required
```env
PORT=3007
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=policy_service_db
DB_USER=postgres
DB_PASSWORD=postgres
```

### Optional
```env
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
REDIS_HOST=localhost
REDIS_PORT=6379
```

## Docker Commands

### Start all services
```bash
docker-compose up -d
```

### View logs
```bash
docker-compose logs -f
```

### Stop all services
```bash
docker-compose down
```

### Rebuild and start
```bash
docker-compose up -d --build
```

## Troubleshooting

### Port Already in Use
If port 3007 is in use, change it in `.env`:
```env
PORT=3008
```

### Database Connection Failed
1. Check PostgreSQL is running:
```bash
docker-compose ps
```

2. Check database credentials in `.env`

3. Test connection:
```bash
docker-compose exec postgres psql -U postgres -d policy_service_db
```

### Build Errors
Clear and reinstall:
```bash
rm -rf node_modules dist
npm install
npm run build
```

## Development Workflow

1. **Create a feature branch**
```bash
git checkout -b feature/policy-management
```

2. **Make changes** to code in `src/`

3. **Run tests**
```bash
npm test
```

4. **Build and verify**
```bash
npm run build
npm start
```

5. **Commit and push**
```bash
git add .
git commit -m "feat: implement policy management"
git push origin feature/policy-management
```

## Project Structure

```
src/
├── config/          # Configuration
├── controllers/     # HTTP request handlers
├── middleware/      # Express middleware
├── models/          # Database models
├── repositories/    # Data access layer
├── routes/          # API routes
├── services/        # Business logic
├── types/           # TypeScript types
├── utils/           # Utilities
└── index.ts         # Entry point
```

## Next Steps

1. Implement database models (Task 49.1)
2. Create policy management endpoints (Task 49.2)
3. Add policy versioning (Task 49.2)
4. Implement template library (Task 49.3)
5. Add compliance framework mapping (Task 49.4)
6. Implement policy distribution (Task 49.5)

## Support

For issues or questions:
- Check the main README.md
- Review SETUP_COMPLETE.md for detailed setup info
- Consult the microservices architecture documentation

## Status

✅ Project structure created
✅ Dependencies installed
✅ Build configuration verified
⏳ Core functionality pending (Task 49)
