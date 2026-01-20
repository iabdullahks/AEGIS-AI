# Configuration Service Quick Reference

Quick reference guide for using the Configuration Service in VerifyWise microservices.

## Quick Start

```bash
# Deploy Configuration Service
cd kubernetes/microservices
./scripts/deploy-config-service.sh

# Test Configuration Service
./scripts/test-config-service.sh

# Verify deployment
kubectl get configmaps,secrets,jobs -n verifywise-dev -l app=config-service
```

## Common Operations

### Get Configuration Value

```bash
# Get service-specific config
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/dev/auth-service/jwt/expiration

# Get global config
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/global/logging/level
```

### Set Configuration Value

```bash
# Set service-specific config
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/dev/auth-service/jwt/expiration "7200"

# Set global config
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/global/logging/level "debug"
```

### List Configurations

```bash
# List all configuration keys
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/

# List keys for a specific service
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/dev/auth-service/

# Get all configurations recursively
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -recurse config/
```

### Delete Configuration

```bash
# Delete a single key
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete config/dev/old-service/setting

# Delete all keys under a prefix
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete -recurse config/dev/old-service/
```

## Configuration Structure

```
config/
├── global/                          # Global configurations
│   ├── database/
│   ├── logging/
│   └── monitoring/
├── dev/                             # Development environment
│   ├── database/
│   ├── event_bus/
│   ├── service_registry/
│   ├── auth-service/
│   ├── project-service/
│   └── ...
├── staging/                         # Staging environment
└── production/                      # Production environment
```

## Using Client Libraries

### TypeScript/JavaScript

```typescript
import { ConfigServiceClient } from './config-client';

const configClient = new ConfigServiceClient({
  serviceName: 'auth-service',
  environment: 'dev'
});

// Get configuration
const jwtExpiration = await configClient.getConfig('jwt/expiration');

// Get global configuration
const logLevel = await configClient.getGlobalConfig('logging/level');

// Watch for changes
configClient.watchConfig('jwt/expiration', (newValue) => {
  console.log('Configuration updated:', newValue);
});
```

### Python

```python
from config_client import ConfigServiceClient

config_client = ConfigServiceClient(
    service_name='evaluation-service',
    environment='dev'
)

# Get configuration
db_name = config_client.get_config('database/name')

# Get global configuration
log_level = config_client.get_global_config('logging/level')
```

## HTTP API Access

### Get Configuration

```bash
# Get raw value
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration?raw

# Get with metadata
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration
```

### Set Configuration

```bash
# Set value
curl -X PUT -d '7200' \
  http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration
```

### List Keys

```bash
# List keys under prefix
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/?keys
```

### Watch for Changes

```bash
# Blocking query (waits for changes)
curl "http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration?wait=30s&index=0"
```

## Backup and Restore

### Backup

```bash
# Export all configurations
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv export config/ > config-backup.json

# Backup with timestamp
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv export config/ > "config-backup-$(date +%Y%m%d-%H%M%S).json"
```

### Restore

```bash
# Import from backup
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv import @config-backup.json
```

## Secrets Management

### View Secrets

```bash
# List secrets
kubectl get secret config-secrets -n verifywise-dev

# Get secret value (base64 encoded)
kubectl get secret config-secrets -n verifywise-dev -o jsonpath='{.data.jwt-secret}' | base64 -d
```

### Update Secrets

```bash
# Update secret
kubectl create secret generic config-secrets \
  --from-literal=jwt-secret=new-secret-value \
  --dry-run=client -o yaml | kubectl apply -f -

# Restart services to pick up new secrets
kubectl rollout restart deployment/auth-service -n verifywise-dev
```

## Service-Specific Configurations

### Auth Service

```bash
# Database name
consul kv get config/dev/auth-service/database/name

# JWT expiration
consul kv get config/dev/auth-service/jwt/expiration

# OAuth enabled
consul kv get config/dev/auth-service/oauth/enabled
```

### Project Service

```bash
# Database name
consul kv get config/dev/project-service/database/name

# AI suggestions feature
consul kv get config/dev/project-service/features/ai_suggestions

# Auto assessment feature
consul kv get config/dev/project-service/features/auto_assessment
```

### Risk Service

```bash
# Database name
consul kv get config/dev/risk-service/database/name

# Scoring algorithm
consul kv get config/dev/risk-service/scoring/algorithm

# External repositories
consul kv get config/dev/risk-service/external_repos/mit/enabled
```

## Monitoring

### Check Health

```bash
# Check Consul health
kubectl exec -n verifywise-dev consul-0 -- consul members

# Check KV store
kubectl exec -n verifywise-dev consul-0 -- consul kv get config/initialized
```

### View Logs

```bash
# Consul logs
kubectl logs -n verifywise-dev consul-0

# Initialization job logs
kubectl logs -n verifywise-dev job/config-service-init
```

### Metrics

```bash
# Get Consul metrics
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/agent/metrics?format=prometheus
```

## Troubleshooting

### Configuration Not Found

```bash
# Check if key exists
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/dev/service-name/key

# List all keys for service
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/dev/service-name/
```

### Service Can't Connect

```bash
# Check Consul service
kubectl get svc consul -n verifywise-dev

# Check Consul pod
kubectl get pods -n verifywise-dev -l app=consul

# Test connectivity
kubectl exec -n verifywise-dev <service-pod> -- \
  curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/status/leader
```

### Reinitialize Configurations

```bash
# Delete initialization flag
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete config/initialized

# Delete and recreate initialization job
kubectl delete job config-service-init -n verifywise-dev
kubectl apply -f infrastructure/config-service-consul-kv.yaml
```

## Environment-Specific Configurations

### Development

```bash
# Set development-specific config
consul kv put config/dev/database/host "postgres.verifywise-dev.svc.cluster.local"
consul kv put config/dev/debug "true"
consul kv put config/dev/log_level "debug"
```

### Staging

```bash
# Set staging-specific config
consul kv put config/staging/database/host "postgres.verifywise-staging.svc.cluster.local"
consul kv put config/staging/debug "false"
consul kv put config/staging/log_level "info"
```

### Production

```bash
# Set production-specific config
consul kv put config/production/database/host "postgres.verifywise-prod.svc.cluster.local"
consul kv put config/production/debug "false"
consul kv put config/production/log_level "warn"
```

## Best Practices

1. **Use hierarchical keys**: Organize configurations in a clear hierarchy
2. **Environment separation**: Keep dev, staging, and production configs separate
3. **Global configs**: Use global configs for shared settings
4. **Secrets in Kubernetes**: Store sensitive values in Kubernetes Secrets
5. **Configuration watching**: Implement watchers for dynamic updates
6. **Regular backups**: Export configurations regularly
7. **Version control**: Track configuration changes in git (non-sensitive values)
8. **Documentation**: Document configuration keys and their purposes

## Quick Commands Cheat Sheet

```bash
# Deploy
./scripts/deploy-config-service.sh

# Test
./scripts/test-config-service.sh

# Get config
consul kv get config/dev/service/key

# Set config
consul kv put config/dev/service/key "value"

# List configs
consul kv get -keys config/dev/service/

# Delete config
consul kv delete config/dev/service/key

# Export configs
consul kv export config/ > backup.json

# Import configs
consul kv import @backup.json

# Watch config
consul watch -type=key -key=config/dev/service/key

# Get secret
kubectl get secret config-secrets -n verifywise-dev -o jsonpath='{.data.key}' | base64 -d
```

## References

- [Full Documentation](infrastructure/CONFIG_SERVICE_README.md)
- [Consul KV Documentation](https://www.consul.io/docs/dynamic-app-config/kv)
- [Consul HTTP API](https://www.consul.io/api-docs/kv)
- [Deployment Guide](scripts/deploy-config-service.sh)
- [Test Script](scripts/test-config-service.sh)
