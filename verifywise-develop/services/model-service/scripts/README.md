# Model Service Scripts

This directory contains utility scripts for the Model Service.

## Available Scripts

### Data Migration

#### `migrate-models.ts`
TypeScript migration script that migrates model inventory data from the monolithic database to the Model Service database.

**Features**:
- Batch processing
- Dry-run mode
- Data transformation
- Integrity verification
- Comprehensive error handling

**Usage**:
```bash
# Direct execution
ts-node scripts/migrate-models.ts

# Using npm
npm run migrate:models
npm run migrate:models:dry-run
```

#### `migrate-models.sh` (Unix/Linux/Mac)
Shell wrapper for the migration script with additional features:
- Environment validation
- Dependency checking
- Command-line argument parsing
- Help documentation

**Usage**:
```bash
# Dry run
./scripts/migrate-models.sh --dry-run

# Actual migration
./scripts/migrate-models.sh

# Custom batch size
./scripts/migrate-models.sh --batch-size 50

# Help
./scripts/migrate-models.sh --help
```

#### `migrate-models.bat` (Windows)
Windows batch file wrapper for the migration script.

**Usage**:
```cmd
REM Dry run
scripts\migrate-models.bat --dry-run

REM Actual migration
scripts\migrate-models.bat

REM Custom batch size
scripts\migrate-models.bat --batch-size 50

REM Help
scripts\migrate-models.bat --help
```

### Infrastructure Validation

#### `validate-infrastructure.sh` / `validate-infrastructure.bat`
Validates that all infrastructure components are properly configured and running.

**Usage**:
```bash
# Unix/Linux/Mac
./scripts/validate-infrastructure.sh

# Windows
scripts\validate-infrastructure.bat
```

### Deployment

#### `build-and-push.sh` / `build-and-push.bat`
Builds Docker image and pushes to container registry.

**Features**:
- Configurable image tags
- Automatic latest tag
- Registry configuration
- Progress feedback

**Usage**:
```bash
# Unix/Linux/Mac
./scripts/build-and-push.sh [tag]
./scripts/build-and-push.sh v1.0.0

# Windows
scripts\build-and-push.bat [tag]
scripts\build-and-push.bat v1.0.0
```

#### `deploy-k8s.sh` / `deploy-k8s.bat`
Deploys the Model Service to Kubernetes.

**Features**:
- Namespace creation
- Manifest application
- Rollout monitoring
- Status reporting

**Usage**:
```bash
# Unix/Linux/Mac
./scripts/deploy-k8s.sh [environment]
./scripts/deploy-k8s.sh production

# Windows
scripts\deploy-k8s.bat [environment]
scripts\deploy-k8s.bat production
```

#### `test-deployment.sh` / `test-deployment.bat`
Tests and validates Kubernetes deployment.

**Features**:
- Deployment status verification
- Pod health checks
- Service endpoint testing
- Health probe validation
- HPA configuration check
- Log analysis
- Event monitoring

**Usage**:
```bash
# Unix/Linux/Mac
./scripts/test-deployment.sh [namespace]
./scripts/test-deployment.sh verifywise

# Windows
scripts\test-deployment.bat [namespace]
scripts\test-deployment.bat verifywise
```

## Environment Variables

All scripts use environment variables from the `.env` file. Make sure to configure:

### Database Configuration
```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=model_service_db
DB_USER=postgres
DB_PASSWORD=your_password
```

### Migration-Specific Variables
```bash
MONOLITH_DB_HOST=localhost
MONOLITH_DB_PORT=5432
MONOLITH_DB_NAME=verifywise
MONOLITH_DB_USER=postgres
MONOLITH_DB_PASSWORD=your_password

DRY_RUN=false
BATCH_SIZE=100
```

### Infrastructure Variables
```bash
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
```

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- PostgreSQL client (for database operations)
- Docker (for deployment scripts)
- kubectl (for Kubernetes deployment)

## Documentation

For detailed information about specific scripts:

- **Migration**: See `MIGRATION_GUIDE.md` and `MIGRATION_QUICK_REFERENCE.md`
- **Infrastructure**: See `INFRASTRUCTURE_INTEGRATION.md` and `INFRASTRUCTURE_QUICK_REFERENCE.md`
- **Deployment**: See `DEPLOYMENT_GUIDE.md` and `KUBERNETES_QUICK_REFERENCE.md`
- **Task Summaries**: See `TASK_*_IMPLEMENTATION_SUMMARY.md` files

## Troubleshooting

### Permission Denied (Unix/Linux/Mac)
```bash
chmod +x scripts/*.sh
```

### Script Not Found
Make sure you're in the Model Service directory:
```bash
cd services/model-service
```

### Database Connection Failed
- Verify database credentials in `.env`
- Check if database is running
- Test connection manually

### Node Modules Missing
```bash
npm install
```

## Support

For issues or questions:
- Check the relevant documentation
- Review script output for error messages
- Contact the development team
