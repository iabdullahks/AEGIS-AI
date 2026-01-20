# Risk Service Scripts

This directory contains scripts for building, deploying, testing, and managing the Risk Service.

## Deployment Scripts

### build-and-push.sh / build-and-push.bat
Build Docker image and push to registry.

**Usage**:
```bash
# Linux/Mac
./scripts/build-and-push.sh [tag]

# Windows
scripts\build-and-push.bat [tag]

# Examples
./scripts/build-and-push.sh latest
./scripts/build-and-push.sh v1.0.0

# Custom registry
export DOCKER_REGISTRY=your-registry.com/your-org
./scripts/build-and-push.sh v1.0.0
```

**What it does**:
- Builds Docker image from Dockerfile
- Tags image with specified tag (default: latest)
- Pushes image to Docker registry
- Also tags and pushes as 'latest' if custom tag provided

### deploy-k8s.sh / deploy-k8s.bat
Deploy Risk Service to Kubernetes cluster.

**Usage**:
```bash
# Linux/Mac
./scripts/deploy-k8s.sh [environment]

# Windows
scripts\deploy-k8s.bat [environment]

# Examples
./scripts/deploy-k8s.sh development
./scripts/deploy-k8s.sh staging
./scripts/deploy-k8s.sh production
```

**What it does**:
- Creates verifywise namespace if needed
- Applies Kubernetes manifests from k8s/deployment.yaml
- Waits for deployment to be ready
- Displays deployment status (deployment, pods, service, HPA)

### test-deployment.sh / test-deployment.bat
Validate Risk Service deployment in Kubernetes.

**Usage**:
```bash
# Linux/Mac
./scripts/test-deployment.sh

# Windows
scripts\test-deployment.bat
```

**What it checks**:
- ✅ Namespace exists
- ✅ Deployment is ready with correct replica count
- ✅ Service is created
- ✅ HPA is configured
- ✅ All pods are running
- ✅ Health endpoint is responding
- ✅ No errors in recent logs
- ✅ Resource usage (if metrics-server available)

## Migration Scripts

### migrate-risks.sh / migrate-risks.bat
Migrate risk data from monolithic database to Risk Service database.

**Usage**:
```bash
# Linux/Mac
./scripts/migrate-risks.sh

# Windows
scripts\migrate-risks.bat

# Dry run (preview without changes)
DRY_RUN=true ./scripts/migrate-risks.sh
npm run migrate:risks:dry-run
```

**What it does**:
- Connects to monolithic database
- Exports risks, vendors, and related data
- Transforms data to Risk Service schema
- Imports data to Risk Service database
- Validates data integrity

### verify-migration.ts
Verify data migration integrity.

**Usage**:
```bash
npm run verify:migration
# or
ts-node scripts/verify-migration.ts
```

**What it checks**:
- Record counts match
- Data integrity preserved
- Relationships maintained
- No data loss

## Testing Scripts

### test-events.ts
Test event publishing and consumption.

**Usage**:
```bash
npm run test:events
# or
ts-node scripts/test-events.ts
```

**What it tests**:
- Event publishing to RabbitMQ
- Event consumption from subscriptions
- Event schema validation
- Event delivery reliability

### validate-infrastructure.sh / validate-infrastructure.bat
Validate infrastructure service integration.

**Usage**:
```bash
# Linux/Mac
./scripts/validate-infrastructure.sh

# Windows
scripts\validate-infrastructure.bat

# Or via npm
npm run validate:infrastructure
```

**What it validates**:
- Service registry connection (Consul)
- Configuration service connection
- Event bus connection (RabbitMQ)
- Database connection (PostgreSQL)
- Redis cache connection
- Health check endpoints

## Script Permissions

Make scripts executable on Linux/Mac:
```bash
chmod +x scripts/*.sh
```

## Environment Variables

Scripts use these environment variables:

### Build Scripts
- `DOCKER_REGISTRY`: Docker registry URL (default: verifywise)

### Deployment Scripts
- `KUBECONFIG`: Path to kubectl config file
- `NAMESPACE`: Kubernetes namespace (default: verifywise)

### Migration Scripts
- `MONOLITH_DB_HOST`: Monolithic database host
- `MONOLITH_DB_PORT`: Monolithic database port
- `MONOLITH_DB_NAME`: Monolithic database name
- `MONOLITH_DB_USER`: Monolithic database user
- `MONOLITH_DB_PASSWORD`: Monolithic database password
- `DRY_RUN`: Set to 'true' for dry run mode

### Test Scripts
- `SERVICE_URL`: Risk Service URL for testing
- `RABBITMQ_HOST`: RabbitMQ host for event testing
- `CONSUL_HOST`: Consul host for registry testing

## Common Workflows

### Initial Deployment
```bash
# 1. Build and push image
./scripts/build-and-push.sh v1.0.0

# 2. Deploy to Kubernetes
./scripts/deploy-k8s.sh development

# 3. Validate deployment
./scripts/test-deployment.sh

# 4. Validate infrastructure
./scripts/validate-infrastructure.sh
```

### Update Deployment
```bash
# 1. Build new version
./scripts/build-and-push.sh v1.1.0

# 2. Update Kubernetes deployment
kubectl set image deployment/risk-service -n verifywise \
  risk-service=verifywise/risk-service:v1.1.0

# 3. Monitor rollout
kubectl rollout status deployment/risk-service -n verifywise

# 4. Test new version
./scripts/test-deployment.sh
```

### Data Migration
```bash
# 1. Dry run to preview
DRY_RUN=true ./scripts/migrate-risks.sh

# 2. Perform migration
./scripts/migrate-risks.sh

# 3. Verify migration
npm run verify:migration
```

### Troubleshooting
```bash
# Check deployment status
kubectl get all -l app=risk-service -n verifywise

# View logs
kubectl logs -l app=risk-service -n verifywise --tail=100

# Test infrastructure
./scripts/validate-infrastructure.sh

# Test events
npm run test:events
```

## Prerequisites

### For Deployment Scripts
- Docker installed and configured
- kubectl installed and configured
- Access to Kubernetes cluster
- Access to Docker registry

### For Migration Scripts
- Node.js and npm installed
- TypeScript installed (npm install -g typescript ts-node)
- Access to both databases
- Database credentials configured

### For Test Scripts
- Service deployed and running
- Infrastructure services available
- Network access to services

## Troubleshooting

### Build fails
- Check Docker is running
- Verify Dockerfile syntax
- Check network connectivity

### Deployment fails
- Verify kubectl is configured: `kubectl cluster-info`
- Check namespace exists: `kubectl get namespace verifywise`
- Verify image exists in registry
- Check Kubernetes manifests syntax

### Tests fail
- Verify service is deployed: `kubectl get deployment risk-service -n verifywise`
- Check pod logs: `kubectl logs -l app=risk-service -n verifywise`
- Verify infrastructure services are running
- Check network connectivity

### Migration fails
- Verify database credentials
- Check database connectivity
- Review migration logs
- Try dry run first

## Related Documentation

- [Deployment Guide](../DEPLOYMENT_GUIDE.md) - Comprehensive deployment instructions
- [Kubernetes Quick Reference](../KUBERNETES_QUICK_REFERENCE.md) - Quick kubectl commands
- [Migration Guide](../MIGRATION_GUIDE.md) - Data migration details
- [Infrastructure Integration](../INFRASTRUCTURE_INTEGRATION.md) - Service integration details

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review related documentation
3. Check service logs: `kubectl logs -l app=risk-service -n verifywise`
4. Contact the VerifyWise team
