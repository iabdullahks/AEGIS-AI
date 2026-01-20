# Model Service

The Model Service is a microservice responsible for managing AI model inventory, model metadata, model versions, and model metrics within the VerifyWise platform.

## Overview

This service provides:
- AI model inventory management
- Model metadata tracking (version, parameters, training data)
- Model risk assessment
- Model lifecycle management
- Model performance tracking
- Integration with MLFlow

## Architecture

The Model Service follows a layered architecture:

```
src/
├── config/          # Configuration files
├── controllers/     # HTTP request handlers
├── services/        # Business logic
├── repositories/    # Data access layer
├── models/          # Sequelize models
├── routes/          # Express routes
├── middleware/      # Express middleware
├── utils/           # Utility functions
└── types/           # TypeScript type definitions
```

## Technology Stack

- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Sequelize ORM
- **Event Bus**: RabbitMQ
- **Service Registry**: Consul
- **Configuration**: Consul KV
- **Logging**: Winston
- **MLFlow**: Integration for model tracking

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- RabbitMQ 3.12+
- Consul 1.16+
- MLFlow (optional)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Copy environment configuration:
```bash
cp .env.example .env
```

3. Configure environment variables in `.env`

4. Set up the database:
```bash
npm run migrate
```

## Development

Start the service in development mode:
```bash
npm run dev
```

The service will be available at `http://localhost:3003`

## Building

Build the TypeScript code:
```bash
npm run build
```

## Running in Production

```bash
npm run build
npm start
```

## API Endpoints

### Health Checks
- `GET /api/health` - Service health status
- `GET /api/health/ready` - Readiness check
- `GET /api/health/live` - Liveness check

### Models
- `GET /api/models` - List all models
- `POST /api/models` - Create a new model
- `GET /api/models/search` - Search models
- `GET /api/models/stats` - Get model statistics
- `GET /api/models/:id` - Get model by ID
- `PUT /api/models/:id` - Update model
- `DELETE /api/models/:id` - Delete model
- `PATCH /api/models/:id/status` - Update model status
- `GET /api/models/:id/versions` - Get model versions
- `POST /api/models/:id/versions` - Create model version

### Model Metrics
- `GET /api/models/:id/metrics` - Get model metrics
- `POST /api/models/:id/metrics` - Record model metrics
- `GET /api/models/:id/metrics/latest` - Get latest metrics
- `GET /api/models/:id/metrics/history` - Get metrics history
- `GET /api/models/:id/metrics/aggregated` - Get aggregated metrics
- `GET /api/models/:id/metrics/trend` - Get metrics trend
- `GET /api/models/:id/metrics/compare` - Compare version metrics
- `GET /api/models/metrics/:metricsId` - Get specific metrics
- `PUT /api/models/metrics/:metricsId` - Update specific metrics
- `DELETE /api/models/metrics/:metricsId` - Delete specific metrics

### MLFlow Integration
- `GET /api/models/mlflow/status` - Get MLFlow integration status
- `GET /api/models/mlflow/tracking-uri` - Get MLFlow tracking URI
- `POST /api/models/mlflow/sync/experiments` - Sync MLFlow experiments
- `POST /api/models/mlflow/sync/models` - Sync MLFlow registered models
- `POST /api/models/mlflow/sync/all` - Sync all MLFlow data
- `GET /api/models/mlflow/experiments` - List all experiments
- `GET /api/models/mlflow/experiments/:experimentId` - Get experiment by ID
- `GET /api/models/mlflow/experiments/name/:experimentName` - Get experiment by name
- `GET /api/models/mlflow/experiments/:experimentId/runs` - List experiment runs
- `POST /api/models/mlflow/runs/search` - Search runs across experiments
- `GET /api/models/mlflow/runs/:runId` - Get run info
- `GET /api/models/mlflow/runs/:runId/metrics/:metricKey/history` - Get metric history
- `GET /api/models/mlflow/registered-models` - List registered models
- `GET /api/models/mlflow/models/:modelName` - Get MLFlow model info
- `GET /api/models/mlflow/models/:modelName/versions/:version` - Get model version info

## Events

### Published Events
- `model.registered` - When a new model is registered
- `model.updated` - When a model is updated
- `model.deployed` - When a model is deployed
- `model.retired` - When a model is retired
- `model.version_created` - When a new model version is created

### Consumed Events
- `evaluation.completed` - Updates model metrics
- `risk.identified` - Links model risks

## Configuration

The service can be configured through environment variables or Consul KV. See `.env.example` for available options.

### Key Configuration Options

- `PORT` - Service port (default: 3003)
- `DB_HOST` - PostgreSQL host
- `DB_NAME` - Database name
- `RABBITMQ_HOST` - RabbitMQ host
- `SERVICE_REGISTRY_HOST` - Consul host
- `MLFLOW_TRACKING_URI` - MLFlow tracking server URI

## Database Schema

The service uses the following main tables:
- `models` - Model inventory
- `model_versions` - Model version history
- `model_metrics` - Model performance metrics
- `model_deployments` - Model deployment records

## Testing

Run tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Linting and Formatting

Lint code:
```bash
npm run lint
```

Format code:
```bash
npm run format
```

## Docker

Build Docker image:
```bash
docker build -t model-service:latest .
```

Run with Docker:
```bash
docker run -p 3003:3003 --env-file .env model-service:latest
```

Or use the automated build script:
```bash
# Linux/Mac
./scripts/build-and-push.sh [tag]

# Windows
scripts\build-and-push.bat [tag]
```

## Kubernetes Deployment

The Model Service is ready for Kubernetes deployment with complete automation and documentation.

### Quick Deployment

```bash
# Build and push Docker image
./scripts/build-and-push.sh

# Deploy to Kubernetes
./scripts/deploy-k8s.sh

# Test deployment
./scripts/test-deployment.sh
```

### Deployment Scripts

**Linux/Mac:**
- `scripts/build-and-push.sh` - Build and push Docker image
- `scripts/deploy-k8s.sh` - Deploy to Kubernetes
- `scripts/test-deployment.sh` - Test deployment

**Windows:**
- `scripts/build-and-push.bat` - Build and push Docker image
- `scripts/deploy-k8s.bat` - Deploy to Kubernetes
- `scripts/test-deployment.bat` - Test deployment

### Deployment Documentation

- **DEPLOYMENT_GUIDE.md** - Comprehensive deployment guide with step-by-step instructions
- **KUBERNETES_QUICK_REFERENCE.md** - Quick reference for common Kubernetes operations
- **DEPLOYMENT_COMPLETE.md** - Deployment completion summary and architecture

### Kubernetes Resources

The deployment includes:
- **Deployment**: 2-10 replicas with HPA
- **Service**: ClusterIP on port 3003
- **ConfigMap**: Application configuration
- **Secret**: Sensitive credentials
- **HorizontalPodAutoscaler**: CPU and memory-based scaling

### Manual Deployment

Deploy to Kubernetes manually:
```bash
kubectl apply -f k8s/deployment.yaml
```

Check deployment status:
```bash
kubectl get all -l app=model-service -n verifywise
```

## Monitoring

The service exposes:
- Health check endpoints for Kubernetes probes
- Structured logs in JSON format
- Metrics for Prometheus (to be implemented)
- Distributed tracing with correlation IDs

## Service Registry

The service automatically registers with Consul on startup and deregisters on shutdown.

## MLFlow Integration

The Model Service provides comprehensive integration with MLFlow for model tracking, experiment management, and metadata synchronization.

### Configuration

Enable MLFlow integration by setting the following environment variables:

```bash
MLFLOW_ENABLED=true
MLFLOW_TRACKING_URI=http://localhost:5000
```

### MLFlow API Endpoints

#### Status and Configuration
- `GET /api/models/mlflow/status` - Get MLFlow integration status
- `GET /api/models/mlflow/tracking-uri` - Get MLFlow tracking URI

#### Synchronization
- `POST /api/models/mlflow/sync/experiments` - Sync experiments from MLFlow
- `POST /api/models/mlflow/sync/models` - Sync registered models from MLFlow
- `POST /api/models/mlflow/sync/all` - Sync all data from MLFlow

#### Experiment Tracking
- `GET /api/models/mlflow/experiments` - List all experiments
- `GET /api/models/mlflow/experiments/:experimentId` - Get experiment by ID
- `GET /api/models/mlflow/experiments/name/:experimentName` - Get experiment by name
- `GET /api/models/mlflow/experiments/:experimentId/runs` - List runs for an experiment
- `POST /api/models/mlflow/runs/search` - Search runs across experiments
- `GET /api/models/mlflow/runs/:runId` - Get run details
- `GET /api/models/mlflow/runs/:runId/metrics/:metricKey/history` - Get metric history

#### Registered Models
- `GET /api/models/mlflow/registered-models` - List all registered models
- `GET /api/models/mlflow/models/:modelName` - Get model info
- `GET /api/models/mlflow/models/:modelName/versions/:version` - Get model version info

### Features

1. **Experiment Sync**: Automatically sync MLFlow experiments and runs as models in the inventory
2. **Model Sync**: Sync registered models and their versions from MLFlow
3. **Metrics Extraction**: Extract and map standard metrics (accuracy, precision, recall, F1, etc.)
4. **Model Type Inference**: Automatically infer model type from MLFlow tags and parameters
5. **Status Mapping**: Map MLFlow run/stage status to Model Service status

### Example Usage

```bash
# Check MLFlow status
curl http://localhost:3003/api/models/mlflow/status

# List experiments
curl http://localhost:3003/api/models/mlflow/experiments

# Sync all MLFlow data
curl -X POST http://localhost:3003/api/models/mlflow/sync/all

# Search runs with filter
curl -X POST http://localhost:3003/api/models/mlflow/runs/search \
  -H "Content-Type: application/json" \
  -d '{"experimentIds": ["1", "2"], "filter": "metrics.accuracy > 0.9"}'

# Get metric history
curl http://localhost:3003/api/models/mlflow/runs/abc123/metrics/accuracy/history
```

## Development Status

### Completed Tasks
- ✓ Task 32: Create Model Service project structure
- ✓ Task 33: Implement Model Service core functionality
- ✓ Task 34: Implement event publishing and consumption
- ✓ Task 35: Integrate with infrastructure services
- ✓ Task 36: Migrate model data from monolith
- ✓ Task 37: Deploy Model Service

### Upcoming Tasks
- Task 38: Update API Gateway routing
- Task 39: Checkpoint - Validate Model Service

## License

Copyright © 2024 VerifyWise Team
