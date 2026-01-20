# Auth Service Scripts

This directory contains utility scripts for managing the Auth Service.

## Available Scripts

### 1. Database Setup (`setup-database.*`)

Sets up the Auth Service database with initial schema and seed data.

**Files**:
- `setup-database.ts` - TypeScript implementation
- `setup-database.sh` - Linux/Mac wrapper
- `setup-database.bat` - Windows wrapper

**Usage**:
```bash
# Linux/Mac
./scripts/setup-database.sh

# Windows
scripts\setup-database.bat
```

**See**: `DATABASE_SETUP.md` for detailed documentation

### 2. User Migration (`migrate-users.*`)

Migrates user data from the monolithic database to Auth Service.

**Files**:
- `migrate-users.ts` - TypeScript implementation
- `migrate-users.sh` - Linux/Mac wrapper
- `migrate-users.bat` - Windows wrapper

**Usage**:
```bash
# Dry run (test mode)
./scripts/migrate-users.sh --dry-run

# Production migration
./scripts/migrate-users.sh
```

**See**: `USER_MIGRATION_GUIDE.md` for detailed documentation

## Quick Reference

| Task | Command | Documentation |
|------|---------|---------------|
| Setup database | `./scripts/setup-database.sh` | `DATABASE_SETUP.md` |
| Migrate users (dry run) | `./scripts/migrate-users.sh --dry-run` | `USER_MIGRATION_GUIDE.md` |
| Migrate users (production) | `./scripts/migrate-users.sh` | `USER_MIGRATION_GUIDE.md` |
| View migration help | `./scripts/migrate-users.sh --help` | `MIGRATION_QUICK_REFERENCE.md` |

## Prerequisites

All scripts require:
- Node.js and npm installed
- PostgreSQL database access
- Proper environment configuration in `.env`

## Environment Configuration

Create a `.env` file in the Auth Service root directory:

```bash
# Auth Service Database
AUTH_DB_HOST=localhost
AUTH_DB_PORT=5433
AUTH_DB_NAME=auth_service
AUTH_DB_USER=auth_user
AUTH_DB_PASSWORD=auth_password

# For migration only
MONOLITH_DB_HOST=localhost
MONOLITH_DB_PORT=5432
MONOLITH_DB_NAME=verifywise
MONOLITH_DB_USER=postgres
MONOLITH_DB_PASSWORD=postgres
```

## Script Execution Order

For initial setup:

1. **Setup Database** - Creates schema and seed data
   ```bash
   ./scripts/setup-database.sh
   ```

2. **Migrate Users** - Migrates users from monolith (if applicable)
   ```bash
   # Test first
   ./scripts/migrate-users.sh --dry-run
   
   # Then run for real
   ./scripts/migrate-users.sh
   ```

## Troubleshooting

### Permission Denied

If you get permission denied errors on Linux/Mac:

```bash
chmod +x scripts/*.sh
```

### Module Not Found

If you get module not found errors:

```bash
npm install
```

### TypeScript Compilation Errors

If you get TypeScript errors:

```bash
npm run build
```

## Support

For detailed documentation, see:
- Database setup: `DATABASE_SETUP.md`
- User migration: `USER_MIGRATION_GUIDE.md`
- Quick reference: `MIGRATION_QUICK_REFERENCE.md`
- Implementation details: `TASK_14_IMPLEMENTATION_SUMMARY.md`


### 3. Docker Build and Push (`build-and-push.*`)

Builds the Docker image and pushes it to a container registry.

**Files**:
- `build-and-push.sh` - Linux/Mac script
- `build-and-push.bat` - Windows script

**Usage**:
```bash
# Linux/Mac - default (localhost:5000)
./scripts/build-and-push.sh

# Windows
scripts\build-and-push.bat

# Custom registry and version
DOCKER_REGISTRY=myregistry.com VERSION=1.0.0 ./scripts/build-and-push.sh

# With additional tags
ADDITIONAL_TAGS=stable,prod ./scripts/build-and-push.sh
```

**Environment Variables**:
- `DOCKER_REGISTRY` - Container registry URL (default: localhost:5000)
- `VERSION` - Image version tag (default: latest)
- `ADDITIONAL_TAGS` - Comma-separated additional tags

### 4. Kubernetes Deployment (`deploy-k8s.*`)

Deploys the Auth Service to a Kubernetes cluster.

**Files**:
- `deploy-k8s.sh` - Linux/Mac script
- `deploy-k8s.bat` - Windows script

**Usage**:
```bash
# Linux/Mac - deploy to default namespace
./scripts/deploy-k8s.sh

# Windows
scripts\deploy-k8s.bat

# Deploy to specific namespace
NAMESPACE=production ./scripts/deploy-k8s.sh

# Deploy to specific environment
ENVIRONMENT=staging ./scripts/deploy-k8s.sh
```

**Environment Variables**:
- `NAMESPACE` - Kubernetes namespace (default: verifywise-services)
- `ENVIRONMENT` - Deployment environment (default: development)

**See**: `DEPLOYMENT_GUIDE.md` for detailed documentation

### 5. Deployment Testing (`test-deployment.*`)

Validates the Auth Service deployment in Kubernetes.

**Files**:
- `test-deployment.sh` - Linux/Mac script
- `test-deployment.bat` - Windows script

**Usage**:
```bash
# Linux/Mac
./scripts/test-deployment.sh

# Windows
scripts\test-deployment.bat

# Test specific namespace
NAMESPACE=production ./scripts/test-deployment.sh
```

**Tests Performed**:
- Namespace existence
- Deployment status
- Pod health
- Service endpoints
- HPA configuration
- ConfigMap and Secret existence
- Health endpoint response

## Complete Deployment Workflow

For a complete deployment from scratch:

```bash
# 1. Setup database
./scripts/setup-database.sh

# 2. Migrate users (if migrating from monolith)
./scripts/migrate-users.sh --dry-run  # Test first
./scripts/migrate-users.sh            # Then migrate

# 3. Build and push Docker image
./scripts/build-and-push.sh

# 4. Deploy to Kubernetes
./scripts/deploy-k8s.sh

# 5. Test deployment
./scripts/test-deployment.sh

# 6. Verify service is running
kubectl port-forward service/auth-service 3001:3001 -n verifywise-services
curl http://localhost:3001/health
```

## Docker and Kubernetes Prerequisites

### Docker Scripts
- Docker installed and running
- Access to container registry
- Docker registry credentials configured (if using remote registry)

### Kubernetes Scripts
- kubectl installed and configured
- Kubernetes cluster access
- Sufficient permissions to create resources in the namespace
- Infrastructure components deployed (PostgreSQL, Redis, RabbitMQ, Consul)

## Additional Documentation

For more detailed information:
- **Deployment**: `DEPLOYMENT_GUIDE.md` - Comprehensive deployment guide
- **Quick Reference**: `KUBERNETES_QUICK_REFERENCE.md` - Quick kubectl commands
- **Database**: `DATABASE_SETUP.md` - Database setup guide
- **Migration**: `USER_MIGRATION_GUIDE.md` - User migration guide
- **Implementation**: `TASK_15_IMPLEMENTATION_SUMMARY.md` - Task 15 summary
