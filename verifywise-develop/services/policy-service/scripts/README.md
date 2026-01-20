# Policy Service Scripts

This directory contains utility scripts for managing the Policy Service.

## Available Scripts

### Deployment Scripts

#### build-and-push.sh / build-and-push.bat
Build and push Docker image to registry.

**Usage:**
```bash
# Linux/Mac
./scripts/build-and-push.sh [tag]

# Windows
scripts\build-and-push.bat [tag]
```

**Parameters:**
- `tag` (optional): Image tag, defaults to 'latest'

**Environment Variables:**
- `DOCKER_REGISTRY`: Docker registry URL (default: 'verifywise')

**Examples:**
```bash
# Build with default 'latest' tag
./scripts/build-and-push.sh

# Build with specific version
./scripts/build-and-push.sh v1.0.0

# Use custom registry
DOCKER_REGISTRY=myregistry.io ./scripts/build-and-push.sh v1.0.0
```

#### deploy-k8s.sh / deploy-k8s.bat
Deploy Policy Service to Kubernetes.

**Usage:**
```bash
# Linux/Mac
./scripts/deploy-k8s.sh [environment]

# Windows
scripts\deploy-k8s.bat [environment]
```

**Parameters:**
- `environment` (optional): Target environment (default: 'development')

**Examples:**
```bash
# Deploy to development
./scripts/deploy-k8s.sh development

# Deploy to production
./scripts/deploy-k8s.sh production
```

#### test-deployment.sh / test-deployment.bat
Test Kubernetes deployment.

**Usage:**
```bash
# Linux/Mac
./scripts/test-deployment.sh

# Windows
scripts\test-deployment.bat
```

**Validates:**
- Namespace exists
- Deployment is ready
- Service is created
- HPA is configured
- Pods are running
- Health endpoint responds
- No critical errors in logs

### Migration Scripts

#### migrate-policies.sh / migrate-policies.bat
Migrate policy data from monolithic database to Policy Service database.

**Usage:**
```bash
# Linux/Mac
./scripts/migrate-policies.sh

# Windows
scripts\migrate-policies.bat
```

**Dry Run:**
```bash
# Linux/Mac
DRY_RUN=true ./scripts/migrate-policies.sh

# Windows
set DRY_RUN=true && scripts\migrate-policies.bat
```

#### verify-migration.ts
Verify policy data migration integrity.

**Usage:**
```bash
npm run verify:migration
```

### Testing Scripts

#### test-events.ts
Test event publishing and consumption.

**Usage:**
```bash
npm run test:events
```

**Tests:**
- Event publishing to RabbitMQ
- Event consumption from subscriptions
- Event schema validation
- Error handling

### Infrastructure Scripts

#### validate-infrastructure.sh / validate-infrastructure.bat
Validate infrastructure service connectivity.

**Usage:**
```bash
# Linux/Mac
./scripts/validate-infrastructure.sh

# Windows
scripts\validate-infrastructure.bat
```

**Validates:**
- Database connectivity (PostgreSQL)
- Event bus connectivity (RabbitMQ)
- Service registry connectivity (Consul)
- Configuration service connectivity (Consul)
- Cache connectivity (Redis)
- Tracing connectivity (Jaeger)

## Script Permissions

### Linux/Mac
Make scripts executable:
```bash
chmod +x scripts/*.sh
```

### Windows
Scripts should be executable by default. If not, run:
```cmd
icacls scripts\*.bat /grant Users:RX
```

## Common Workflows

### Initial Setup
```bash
# 1. Install dependencies
npm install

# 2. Run database migrations
npm run migrate

# 3. Validate infrastructure
./scripts/validate-infrastructure.sh
```

### Development Deployment
```bash
# 1. Build and push image
./scripts/build-and-push.sh dev

# 2. Deploy to Kubernetes
./scripts/deploy-k8s.sh development

# 3. Test deployment
./scripts/test-deployment.sh
```

### Production Deployment
```bash
# 1. Build and push versioned image
./scripts/build-and-push.sh v1.0.0

# 2. Deploy to Kubernetes
./scripts/deploy-k8s.sh production

# 3. Test deployment
./scripts/test-deployment.sh

# 4. Monitor deployment
kubectl rollout status deployment/policy-service -n verifywise
```

### Data Migration
```bash
# 1. Dry run to preview changes
DRY_RUN=true npm run migrate:policies

# 2. Run actual migration
npm run migrate:policies

# 3. Verify migration
npm run verify:migration
```

### Testing
```bash
# 1. Run unit tests
npm test

# 2. Test event system
npm run test:events

# 3. Validate infrastructure
./scripts/validate-infrastructure.sh
```

## Troubleshooting

### Build Issues
```bash
# Check Docker is running
docker ps

# Check Dockerfile syntax
docker build --no-cache -t test .

# View build logs
docker build -t test . 2>&1 | tee build.log
```

### Deployment Issues
```bash
# Check Kubernetes cluster
kubectl cluster-info

# Check namespace
kubectl get namespace verifywise

# Check deployment status
kubectl get deployment policy-service -n verifywise

# View pod logs
kubectl logs -l app=policy-service -n verifywise

# Describe pod for events
kubectl describe pod <pod-name> -n verifywise
```

### Migration Issues
```bash
# Check database connectivity
npm run migrate

# View migration logs
cat logs/migration.log

# Rollback if needed
# (Manual rollback required - restore from backup)
```

### Infrastructure Issues
```bash
# Test individual services
./scripts/validate-infrastructure.sh

# Check service status
kubectl get svc -n verifywise

# Test connectivity from pod
kubectl exec -it <pod-name> -n verifywise -- sh
```

## Environment Variables

Scripts use the following environment variables:

### Build Scripts
- `DOCKER_REGISTRY`: Docker registry URL (default: 'verifywise')

### Deployment Scripts
- `NAMESPACE`: Kubernetes namespace (default: 'verifywise')

### Migration Scripts
- `DRY_RUN`: Run migration in dry-run mode (default: false)
- `SOURCE_DB_*`: Source database connection details
- `TARGET_DB_*`: Target database connection details

### Testing Scripts
- `NODE_ENV`: Environment (development/production)
- `LOG_LEVEL`: Logging level (debug/info/warn/error)

## Additional Resources

- [Deployment Guide](../DEPLOYMENT_GUIDE.md)
- [Kubernetes Quick Reference](../KUBERNETES_QUICK_REFERENCE.md)
- [Migration Guide](../MIGRATION_GUIDE.md)
- [Infrastructure Integration](../INFRASTRUCTURE_INTEGRATION.md)
- [Event Publishing and Consumption](../EVENT_PUBLISHING_CONSUMPTION.md)

## Support

For issues or questions:
- Check script output for error messages
- Review relevant documentation
- Check service logs
- Contact the VerifyWise team
