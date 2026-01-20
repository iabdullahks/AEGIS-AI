# Configuration Service

The Configuration Service provides centralized configuration management for all microservices in the VerifyWise platform. It uses Consul KV as the backend storage, leveraging the existing Consul deployment that also serves as the Service Registry.

## Overview

The Configuration Service enables:
- **Centralized Configuration**: All service configurations stored in one place
- **Environment-Specific Configs**: Separate configurations for dev, staging, and production
- **Dynamic Updates**: Services can watch for configuration changes and reload without restart
- **Secrets Management**: Sensitive values stored securely in Kubernetes Secrets
- **Configuration Versioning**: Track configuration changes over time
- **Service Discovery Integration**: Seamlessly integrated with Consul Service Registry

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Configuration Service                     │
│                                                              │
│  ┌──────────────┐         ┌─────────────────────────────┐  │
│  │   Consul KV  │◄────────┤  Configuration Structure    │  │
│  │   Storage    │         │  config/                    │  │
│  └──────────────┘         │    ├── global/              │  │
│         ▲                 │    ├── dev/                 │  │
│         │                 │    ├── staging/             │  │
│         │                 │    └── production/          │  │
│         │                 └─────────────────────────────┘  │
│         │                                                   │
└─────────┼───────────────────────────────────────────────────┘
          │
          │ HTTP API / Watch API
          │
    ┌─────┴──────┐
    │            │
┌───▼────┐  ┌───▼────┐  ┌────────┐
│ Auth   │  │Project │  │  Risk  │  ... (Other Services)
│Service │  │Service │  │Service │
└────────┘  └────────┘  └────────┘
```

## Configuration Structure

Configurations are organized hierarchically in Consul KV:

```
config/
├── global/                          # Global configurations (all services)
│   ├── database/
│   │   ├── connection_pool/min
│   │   ├── connection_pool/max
│   │   └── retry/max_attempts
│   ├── logging/
│   │   ├── level
│   │   └── format
│   └── monitoring/
│       ├── metrics/enabled
│       └── tracing/sample_rate
│
├── dev/                             # Development environment
│   ├── environment
│   ├── database/
│   │   ├── host
│   │   └── port
│   ├── event_bus/
│   │   ├── host
│   │   └── port
│   ├── auth-service/
│   │   ├── database/name
│   │   └── jwt/expiration
│   ├── project-service/
│   │   └── features/ai_suggestions
│   └── ...
│
├── staging/                         # Staging environment
│   └── ...
│
└── production/                      # Production environment
    └── ...
```

## Deployment

### Prerequisites

- Kubernetes cluster with kubectl configured
- Consul deployed and running (from Task 4)
- Namespace `verifywise-dev` created

### Deploy Configuration Service

```bash
# Deploy from the microservices directory
cd kubernetes/microservices

# Run the deployment script
./scripts/deploy-config-service.sh

# Or deploy manually
kubectl apply -f infrastructure/config-service-setup.yaml
kubectl apply -f infrastructure/config-service-consul-kv.yaml
```

### Verify Deployment

```bash
# Check if initialization job completed
kubectl get jobs -n verifywise-dev -l app=config-service

# Check job logs
kubectl logs -n verifywise-dev job/config-service-init

# Verify configurations in Consul
kubectl exec -n verifywise-dev consul-0 -- consul kv get -recurse config/
```

## Usage

### Accessing Configurations

Services can access configurations through:

1. **HTTP API** (Direct Consul KV access)
2. **Client Libraries** (Provided TypeScript and Python clients)
3. **Environment Variables** (For static configs)
4. **Kubernetes ConfigMaps/Secrets** (For sensitive values)

### Using the Client Library (TypeScript)

```typescript
import { ConfigServiceClient } from './config-client';

// Initialize client
const configClient = new ConfigServiceClient({
  serviceName: 'auth-service',
  environment: 'dev',
  cacheEnabled: true
});

// Get service-specific configuration
const jwtExpiration = await configClient.getConfig('jwt/expiration');

// Get global configuration
const logLevel = await configClient.getGlobalConfig('logging/level');

// Get all configurations
const allConfigs = await configClient.getAllConfigs();

// Watch for configuration changes
configClient.watchConfig('jwt/expiration', (newValue) => {
  console.log('JWT expiration updated:', newValue);
  // Reload configuration
});
```

### Using the Client Library (Python)

```python
from config_client import ConfigServiceClient

# Initialize client
config_client = ConfigServiceClient(
    service_name='evaluation-service',
    environment='dev'
)

# Get service-specific configuration
db_name = config_client.get_config('database/name')

# Get global configuration
log_level = config_client.get_global_config('logging/level')

# Get all configurations
all_configs = config_client.get_all_configs()
```

### Direct Consul KV API

```bash
# Get a configuration value
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration?raw

# Set a configuration value
curl -X PUT -d '7200' http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration

# List all keys under a prefix
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/?keys

# Watch for changes (blocking query)
curl "http://consul.verifywise-dev.svc.cluster.local:8500/v1/kv/config/dev/auth-service/jwt/expiration?wait=30s&index=0"
```

## Configuration Management

### Adding New Configurations

```bash
# Add a new service configuration
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/dev/new-service/database/name "new_service_db"

# Add a global configuration
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/global/feature_flags/new_feature "true"
```

### Updating Configurations

```bash
# Update existing configuration
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv put config/dev/auth-service/jwt/expiration "7200"

# Services watching this key will be notified automatically
```

### Deleting Configurations

```bash
# Delete a specific key
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete config/dev/old-service/setting

# Delete all keys under a prefix
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv delete -recurse config/dev/old-service/
```

### Configuration Versioning

Consul KV doesn't have built-in versioning, but you can implement it:

```bash
# Store configuration with version
consul kv put config/dev/auth-service/jwt/expiration/v1 "3600"
consul kv put config/dev/auth-service/jwt/expiration/v2 "7200"
consul kv put config/dev/auth-service/jwt/expiration/current "v2"

# Services read the current version
CURRENT_VERSION=$(consul kv get config/dev/auth-service/jwt/expiration/current)
VALUE=$(consul kv get config/dev/auth-service/jwt/expiration/$CURRENT_VERSION)
```

## Secrets Management

Sensitive configuration values are stored in Kubernetes Secrets and referenced by services:

```yaml
# Example: Using secrets in a service deployment
apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
spec:
  template:
    spec:
      containers:
      - name: auth-service
        env:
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

### Updating Secrets

```bash
# Update a secret value
kubectl create secret generic config-secrets \
  --from-literal=jwt-secret=new-secret-value \
  --dry-run=client -o yaml | kubectl apply -f -

# Services need to be restarted to pick up new secret values
kubectl rollout restart deployment/auth-service -n verifywise-dev
```

## Environment-Specific Configurations

### Development Environment

- Debug mode enabled
- Verbose logging
- Local database connections
- Relaxed security settings

### Staging Environment

- Production-like settings
- Moderate logging
- Staging database connections
- Standard security settings

### Production Environment

- Debug mode disabled
- Minimal logging
- Production database connections
- Strict security settings
- High availability configurations

## Dynamic Configuration Updates

Services can watch for configuration changes and reload without restart:

```typescript
// Example: Watch for configuration changes
configClient.watchConfig('features/ai_suggestions', (newValue) => {
  // Update feature flag in memory
  featureFlags.aiSuggestions = newValue === 'true';
  console.log('AI suggestions feature updated:', newValue);
});
```

## Monitoring and Observability

### Health Checks

The Configuration Service health is monitored through Consul's health checks:

```bash
# Check Consul health
kubectl exec -n verifywise-dev consul-0 -- consul members

# Check KV store health
kubectl exec -n verifywise-dev consul-0 -- consul kv get config/initialized
```

### Metrics

Consul exposes Prometheus metrics:

```bash
# Access Consul metrics
curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/agent/metrics?format=prometheus
```

### Logs

```bash
# View Consul logs
kubectl logs -n verifywise-dev consul-0

# View initialization job logs
kubectl logs -n verifywise-dev job/config-service-init
```

## Backup and Recovery

### Backup Configurations

```bash
# Export all configurations
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv export config/ > config-backup.json

# Backup to file with timestamp
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv export config/ > "config-backup-$(date +%Y%m%d-%H%M%S).json"
```

### Restore Configurations

```bash
# Restore from backup
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv import @config-backup.json
```

## Security Best Practices

1. **Use Kubernetes Secrets** for sensitive values (passwords, API keys)
2. **Enable Consul ACLs** in production for access control
3. **Use TLS** for Consul communication in production
4. **Rotate secrets regularly** using automated tools
5. **Audit configuration changes** using Consul's audit logging
6. **Limit access** to configuration keys using Consul ACL policies
7. **Encrypt sensitive data** before storing in Consul KV

## Troubleshooting

### Configuration Not Found

```bash
# Check if key exists
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get config/dev/service-name/key

# List all keys for a service
kubectl exec -n verifywise-dev consul-0 -- \
  consul kv get -keys config/dev/service-name/
```

### Service Can't Connect to Consul

```bash
# Check Consul service
kubectl get svc consul -n verifywise-dev

# Check Consul pod
kubectl get pods -n verifywise-dev -l app=consul

# Test connectivity from service pod
kubectl exec -n verifywise-dev <service-pod> -- \
  curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/status/leader
```

### Configuration Changes Not Reflected

1. Check if service is watching for changes
2. Verify cache TTL settings
3. Check service logs for configuration reload errors
4. Restart service if using static configuration loading

## Next Steps

1. **Configure Services**: Update microservices to use Configuration Service
2. **Implement Watchers**: Add configuration watch functionality to services
3. **Set Up Staging/Production**: Create environment-specific configurations
4. **Enable ACLs**: Implement Consul ACLs for production security
5. **Automate Backups**: Set up automated configuration backups

## References

- [Consul KV Store Documentation](https://www.consul.io/docs/dynamic-app-config/kv)
- [Consul HTTP API](https://www.consul.io/api-docs/kv)
- [Consul Watches](https://www.consul.io/docs/dynamic-app-config/watches)
- [Spring Cloud Config](https://spring.io/projects/spring-cloud-config)
- [12-Factor App Config](https://12factor.net/config)

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review Consul logs: `kubectl logs -n verifywise-dev consul-0`
3. Check initialization job logs: `kubectl logs -n verifywise-dev job/config-service-init`
4. Refer to the main microservices documentation
