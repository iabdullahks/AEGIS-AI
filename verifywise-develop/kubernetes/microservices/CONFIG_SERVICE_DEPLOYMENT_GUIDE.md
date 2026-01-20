# Configuration Service Deployment Guide

Complete guide for deploying and configuring the Configuration Service for VerifyWise microservices.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Architecture](#architecture)
4. [Deployment Steps](#deployment-steps)
5. [Configuration](#configuration)
6. [Verification](#verification)
7. [Integration](#integration)
8. [Security](#security)
9. [Troubleshooting](#troubleshooting)

## Overview

The Configuration Service provides centralized configuration management for all microservices using Consul KV as the backend storage. It enables:

- Centralized configuration storage
- Environment-specific configurations (dev, staging, production)
- Dynamic configuration updates without service restarts
- Configuration versioning and rollback
- Secrets management integration
- Configuration change notifications

## Prerequisites

Before deploying the Configuration Service, ensure you have:

1. **Kubernetes Cluster**: Running cluster with kubectl configured
2. **Namespace**: `verifywise-dev` namespace created
3. **Consul**: Service Registry (Consul) deployed and running (Task 4)
4. **Permissions**: Cluster admin or sufficient RBAC permissions

### Verify Prerequisites

```bash
# Check kubectl
kubectl version --client

# Check namespace
kubectl get namespace verifywise-dev

# Check Consul
kubectl get pods -n verifywise-dev -l app=consul
kubectl exec -n verifywise-dev consul-0 -- consul members
```

## Architecture

### Components

1. **Consul KV Store**: Backend storage for configurations
2. **ConfigMaps**: Non-sensitive configuration data
3. **Secrets**: Sensitive configuration values (passwords, API keys)
4. **Initialization Job**: Populates Consul KV with default configurations
5. **Client Libraries**: TypeScript and Python clients for services
6. **RBAC**: Role-based access control for configuration access

### Configuration Hierarchy

```
config/
├── global/                          # Shared across all services
│   ├── database/
│   │   ├── connection_pool/
│   │   └── retry/
│   ├── logging/
│   └── monitoring/
│
├── dev/                             # Development environment
│   ├── environment
│   ├── database/
│   ├── event_bus/
│   ├── service_registry/
│   └── {service-name}/
│       ├── database/
│       ├── features/
│       └── ...
│
├── staging/                         # Staging environment
│   └── ...
│
└── production/                      # Production environment
    └── ...
```

## Deployment Steps

### Step 1: Navigate to Microservices Directory

```bash
cd kubernetes/microservices
```

### Step 2: Review Configuration Files

```bash
# Review setup configuration
cat infrastructure/config-service-setup.yaml

# Review Consul KV initialization
cat infrastructure/config-service-consul-kv.yaml

# Review deployment script
cat scripts/deploy-config-service.sh
```

### Step 3: Deploy Configuration Service

#### Option A: Using Deployment Script (Recommended)

```bash
# Make script executable
chmod +x scripts/deploy-config-service.sh

# Run deployment
./scripts/deploy-config-service.sh
```

#### Option B: Manual Deployment

```bash
# Deploy setup (ConfigMaps, Secrets, RBAC)
kubectl apply -f infrastructure/config-service-setup.yaml

# Deploy Consul KV initialization
kubectl apply -f infrastructure/config-service-consul-kv.yaml

# Wait for initialization to complete
kubectl wait --for=condition=complete job/config-service-init -n verifywise-dev --timeout=180s
```

### Step 4: Verify Deployment

```bash
# Check initialization job
kubectl get jobs -n verifywise-dev -l app=config-service

# Check job logs
kubectl logs -n verifywise-dev job/config-service-init

# Verify configurations in Consul
kubectl exec -n verifywise-dev consul-0 -- consul kv get config/initialized
```

## Configuration

### Default Configurations

The initialization job creates default configurations for:

#### Global Configurations

- Database connection pool settings
- Logging configuration
- Monitoring and metrics settings
- Health check configuration

#### Environment Configurations

- Database connection details
- Event bus connection details
- Service registry connection details

#### Service-Specific Configurations

- Auth Service: JWT settings, OAuth configuration
- Project Service: Feature flags, database settings
- Risk Service: Scoring algorithm, external repositories
- Model Service: MLFlow integration
- Policy Service: Approval workflow, versioning
- Evaluation Service: Framework configuration
- Notification Service: Email, Slack, webhook settings
- Reporting Service: Export formats, caching

### Customizing Configurations

#### Add New Configuration

```bash
# Add service-specific configuration
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/dev/new-service/database/name "new_service_db"

# Add global configuration
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/global/feature_flags/new_feature "true"
```

#### Update Existing Configuration

```bash
# Update configuration value
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/dev/auth-service/jwt/expiration "7200"
```

#### Delete Configuration

```bash
# Delete single key
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete config/dev/old-service/setting

# Delete all keys under prefix
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete -recurse config/dev/old-service/
```

### Managing Secrets

Sensitive values are stored in Kubernetes Secrets:

```bash
# View secret keys
kubectl get secret config-secrets -n verifywise-dev -o jsonpath='{.data}' | jq 'keys'

# Update secret
kubectl create secret generic config-secrets \
  --from-literal=jwt-secret=new-secret-value \
  --from-literal=db-password=new-db-password \
  --dry-run=client -o yaml | kubectl apply -f -

# Restart services to pick up new secrets
kubectl rollout restart deployment/auth-service -n verifywise-dev
```

### Environment-Specific Setup

#### Staging Environment

```bash
# Set staging database
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/staging/database/host "postgres.verifywise-staging.svc.cluster.local"

# Set staging log level
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/staging/log_level "info"

# Disable debug mode
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/staging/debug "false"
```

#### Production Environment

```bash
# Set production database
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/production/database/host "postgres.verifywise-prod.svc.cluster.local"

# Set production log level
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/production/log_level "warn"

# Disable debug mode
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/production/debug "false"

# Enable production features
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/production/monitoring/metrics/enabled "true"
```

## Verification

### Run Test Suite

```bash
# Make test script executable
chmod +x scripts/test-config-service.sh

# Run tests
./scripts/test-config-service.sh
```

### Manual Verification

#### Test Consul Connectivity

```bash
# Check Consul status
kubectl exec -n verifywise-dev consul-0 -- consul members

# Check Consul HTTP API
kubectl exec -n verifywise-dev consul-0 -- \
  curl -s http://localhost:8500/v1/status/leader
```

#### Test Configuration Access

```bash
# Get configuration value
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/dev/auth-service/jwt/expiration

# List all configurations
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/

# Count configuration keys
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/ | wc -l
```

#### Test CRUD Operations

```bash
# Create
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/test/key "test-value"

# Read
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/test/key

# Update
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/test/key "updated-value"

# Delete
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete config/test/key
```

## Integration

### Integrating Services with Configuration Service

#### TypeScript/Node.js Services

1. **Copy Client Library**

```bash
# Extract client library from ConfigMap
kubectl get configmap config-service-client-lib -n verifywise-dev \
  -o jsonpath='{.data.config-client\.ts}' > src/config-client.ts
```

2. **Initialize Client**

```typescript
import { ConfigServiceClient } from './config-client';

const configClient = new ConfigServiceClient({
  serviceName: 'auth-service',
  environment: process.env.ENVIRONMENT || 'dev',
  consulHost: process.env.CONSUL_HOST,
  consulPort: parseInt(process.env.CONSUL_PORT || '8500'),
  cacheEnabled: true,
  cacheTTL: 300000 // 5 minutes
});
```

3. **Load Configuration on Startup**

```typescript
async function loadConfiguration() {
  try {
    // Get service-specific configs
    const dbName = await configClient.getConfig('database/name');
    const jwtExpiration = await configClient.getConfig('jwt/expiration');
    
    // Get global configs
    const logLevel = await configClient.getGlobalConfig('logging/level');
    
    // Apply configurations
    config.database.name = dbName;
    config.jwt.expiration = parseInt(jwtExpiration);
    config.logging.level = logLevel;
    
    console.log('Configuration loaded successfully');
  } catch (error) {
    console.error('Failed to load configuration:', error);
    process.exit(1);
  }
}
```

4. **Watch for Configuration Changes**

```typescript
// Watch for JWT expiration changes
configClient.watchConfig('jwt/expiration', (newValue) => {
  config.jwt.expiration = parseInt(newValue);
  console.log('JWT expiration updated:', newValue);
});

// Watch for feature flag changes
configClient.watchConfig('features/ai_suggestions', (newValue) => {
  config.features.aiSuggestions = newValue === 'true';
  console.log('AI suggestions feature updated:', newValue);
});
```

#### Python Services

1. **Copy Client Library**

```bash
# Extract client library from ConfigMap
kubectl get configmap config-service-client-lib -n verifywise-dev \
  -o jsonpath='{.data.config-client\.py}' > src/config_client.py
```

2. **Initialize Client**

```python
from config_client import ConfigServiceClient
import os

config_client = ConfigServiceClient(
    service_name='evaluation-service',
    environment=os.getenv('ENVIRONMENT', 'dev'),
    consul_host=os.getenv('CONSUL_HOST'),
    consul_port=int(os.getenv('CONSUL_PORT', '8500')),
    cache_ttl=300
)
```

3. **Load Configuration**

```python
def load_configuration():
    try:
        # Get service-specific configs
        db_name = config_client.get_config('database/name')
        frameworks_enabled = config_client.get_config('frameworks/deepeval')
        
        # Get global configs
        log_level = config_client.get_global_config('logging/level')
        
        # Apply configurations
        config['database']['name'] = db_name
        config['frameworks']['deepeval'] = frameworks_enabled == 'true'
        config['logging']['level'] = log_level
        
        print('Configuration loaded successfully')
    except Exception as e:
        print(f'Failed to load configuration: {e}')
        sys.exit(1)
```

### Service Deployment Configuration

Add environment variables to service deployments:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
spec:
  template:
    spec:
      serviceAccountName: config-service-client
      containers:
      - name: auth-service
        image: auth-service:latest
        env:
        - name: ENVIRONMENT
          value: "dev"
        - name: CONSUL_HOST
          value: "consul.verifywise-dev.svc.cluster.local"
        - name: CONSUL_PORT
          value: "8500"
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              name: config-secrets
              key: db-password
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: config-secrets
              key: jwt-secret
```

## Security

### Secrets Management

1. **Update Production Secrets**

```bash
# Generate strong secrets
JWT_SECRET=$(openssl rand -base64 32)
DB_PASSWORD=$(openssl rand -base64 24)
ENCRYPTION_KEY=$(openssl rand -base64 32)

# Update secrets
kubectl create secret generic config-secrets \
  --from-literal=jwt-secret="$JWT_SECRET" \
  --from-literal=db-password="$DB_PASSWORD" \
  --from-literal=encryption-key="$ENCRYPTION_KEY" \
  --dry-run=client -o yaml | kubectl apply -f -
```

2. **Enable Consul ACLs** (Production)

```bash
# Bootstrap ACL system
kubectl exec -n verifywise-dev consul-0 -- consul acl bootstrap

# Create policy for configuration access
kubectl exec -n verifywise-dev consul-0 -- consul acl policy create \
  -name "config-read" \
  -rules 'key_prefix "config/" { policy = "read" }'

# Create token for services
kubectl exec -n verifywise-dev consul-0 -- consul acl token create \
  -description "Service configuration token" \
  -policy-name "config-read"
```

3. **Enable TLS** (Production)

Configure TLS for Consul communication in production environments.

### RBAC Configuration

The Configuration Service uses Kubernetes RBAC:

- **ServiceAccount**: `config-service-client`
- **Role**: `config-service-reader`
- **RoleBinding**: `config-service-reader-binding`

Services should use the `config-service-client` ServiceAccount to access configurations.

## Troubleshooting

### Common Issues

#### 1. Initialization Job Failed

```bash
# Check job status
kubectl get job config-service-init -n verifywise-dev

# View job logs
kubectl logs -n verifywise-dev job/config-service-init

# Delete and recreate job
kubectl delete job config-service-init -n verifywise-dev
kubectl apply -f infrastructure/config-service-consul-kv.yaml
```

#### 2. Configuration Not Found

```bash
# Check if key exists
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/dev/service-name/key

# List all keys for service
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/dev/service-name/

# Reinitialize if needed
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete config/initialized
kubectl delete job config-service-init -n verifywise-dev
kubectl apply -f infrastructure/config-service-consul-kv.yaml
```

#### 3. Service Can't Connect to Consul

```bash
# Check Consul service
kubectl get svc consul -n verifywise-dev

# Check Consul pod
kubectl get pods -n verifywise-dev -l app=consul

# Test connectivity from service pod
kubectl exec -n verifywise-dev <service-pod> -- \
  curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/status/leader

# Check DNS resolution
kubectl exec -n verifywise-dev <service-pod> -- \
  nslookup consul.verifywise-dev.svc.cluster.local
```

#### 4. Configuration Changes Not Reflected

- Verify service is watching for changes
- Check cache TTL settings
- Review service logs for configuration reload errors
- Restart service if using static configuration loading

### Debugging Commands

```bash
# Check Consul health
kubectl exec -n verifywise-dev consul-0 -- consul members

# Check Consul logs
kubectl logs -n verifywise-dev consul-0 --tail=100

# Check initialization job logs
kubectl logs -n verifywise-dev job/config-service-init

# List all resources
kubectl get all,configmaps,secrets -n verifywise-dev -l app=config-service

# Describe resources
kubectl describe job config-service-init -n verifywise-dev
kubectl describe configmap config-service-info -n verifywise-dev
```

## Backup and Recovery

### Backup Configurations

```bash
# Export all configurations
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv export config/ > config-backup-$(date +%Y%m%d-%H%M%S).json

# Backup to persistent storage
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv export config/ | \
  kubectl create configmap config-backup-$(date +%Y%m%d) \
  --from-file=config.json=/dev/stdin -n verifywise-dev
```

### Restore Configurations

```bash
# Restore from backup file
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv import @config-backup.json

# Restore from ConfigMap
kubectl get configmap config-backup-20240114 -n verifywise-dev \
  -o jsonpath='{.data.config\.json}' | \
  kubectl exec -i -n verifywise-dev consul-0 -- consul kv import -
```

## Next Steps

1. **Configure Services**: Update microservices to use Configuration Service
2. **Implement Watchers**: Add configuration watch functionality
3. **Set Up Environments**: Create staging and production configurations
4. **Enable Security**: Implement ACLs and TLS for production
5. **Automate Backups**: Set up automated configuration backups
6. **Monitor Usage**: Track configuration access and changes

## References

- [Configuration Service README](infrastructure/CONFIG_SERVICE_README.md)
- [Quick Reference Guide](CONFIG_SERVICE_QUICK_REFERENCE.md)
- [Consul KV Documentation](https://www.consul.io/docs/dynamic-app-config/kv)
- [Consul HTTP API](https://www.consul.io/api-docs/kv)
- [Kubernetes Secrets](https://kubernetes.io/docs/concepts/configuration/secret/)
