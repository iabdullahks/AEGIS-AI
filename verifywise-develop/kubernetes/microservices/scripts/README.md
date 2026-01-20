# Microservices Scripts

This directory contains scripts for managing and testing the microservices infrastructure.

## Feature Flag Management

### toggle-feature-flag.sh / toggle-feature-flag.bat

Manage the Auth Service feature flag to toggle between microservice and monolith implementations.

**Usage:**
```bash
# Linux/Mac
./toggle-feature-flag.sh [command]

# Windows
toggle-feature-flag.bat [command]
```

**Commands:**
- `status` - Show current feature flag status
- `enable` - Enable Auth Service (route to microservice)
- `disable` - Disable Auth Service (route to monolith)
- `toggle` - Toggle between enabled and disabled
- `help` - Show help message

**Examples:**
```bash
# Check current status
./toggle-feature-flag.sh status

# Enable Auth Service
./toggle-feature-flag.sh enable

# Disable Auth Service (use monolith)
./toggle-feature-flag.sh disable

# Toggle between states
./toggle-feature-flag.sh toggle
```

**Environment Variables:**
- `NAMESPACE` - Kubernetes namespace (default: verifywise-dev)

### test-feature-flags.sh

Automated testing script that tests both code paths (Auth Service and Monolith).

**Usage:**
```bash
./test-feature-flags.sh
```

**What it does:**
1. Tests with Auth Service enabled
2. Tests with Auth Service disabled (monolith)
3. Compares results
4. Restores original state
5. Reports test results

**Environment Variables:**
- `NAMESPACE` - Kubernetes namespace (default: verifywise-dev)
- `API_GATEWAY_URL` - API Gateway URL (default: http://localhost:80)

## Infrastructure Deployment

### setup-minikube.sh

Set up a local Kubernetes cluster using Minikube.

**Usage:**
```bash
./setup-minikube.sh
```

### setup-kind.sh

Set up a local Kubernetes cluster using Kind.

**Usage:**
```bash
./setup-kind.sh
```

### install-infrastructure.sh

Install all infrastructure components (API Gateway, Event Bus, Service Registry, etc.).

**Usage:**
```bash
./install-infrastructure.sh
```

### cleanup.sh

Clean up all deployed resources.

**Usage:**
```bash
./cleanup.sh
```

### verify-setup.sh

Verify that all infrastructure components are running correctly.

**Usage:**
```bash
./verify-setup.sh
```

## Component Deployment

### deploy-api-gateway.sh

Deploy the API Gateway.

**Usage:**
```bash
./deploy-api-gateway.sh
```

### deploy-api-gateway-jwt.sh / deploy-api-gateway-jwt.bat

Deploy the API Gateway with JWT validation support.

**Usage:**
```bash
# Linux/Mac
./deploy-api-gateway-jwt.sh

# Windows
deploy-api-gateway-jwt.bat
```

### deploy-event-bus.sh

Deploy the Event Bus (RabbitMQ).

**Usage:**
```bash
./deploy-event-bus.sh
```

### deploy-service-registry.sh

Deploy the Service Registry (Consul).

**Usage:**
```bash
./deploy-service-registry.sh
```

### deploy-config-service.sh

Deploy the Configuration Service.

**Usage:**
```bash
./deploy-config-service.sh
```

### deploy-monitoring.sh

Deploy the monitoring stack (Prometheus, Grafana, Jaeger, Loki).

**Usage:**
```bash
./deploy-monitoring.sh
```

### setup-cicd.sh

Set up CI/CD pipelines.

**Usage:**
```bash
./setup-cicd.sh
```

## Testing Scripts

### test-api-gateway.sh

Test the API Gateway functionality.

**Usage:**
```bash
./test-api-gateway.sh
```

### test-api-gateway-jwt.sh

Test the API Gateway JWT validation.

**Usage:**
```bash
./test-api-gateway-jwt.sh
```

### test-event-bus.sh

Test the Event Bus functionality.

**Usage:**
```bash
./test-event-bus.sh
```

### test-service-registry.sh

Test the Service Registry functionality.

**Usage:**
```bash
./test-service-registry.sh
```

### test-config-service.sh

Test the Configuration Service functionality.

**Usage:**
```bash
./test-config-service.sh
```

### test-monitoring.sh

Test the monitoring stack.

**Usage:**
```bash
./test-monitoring.sh
```

## Validation Scripts

### validate-infrastructure.sh

Validate that all infrastructure components are working correctly.

**Usage:**
```bash
./validate-infrastructure.sh
```

## Common Workflows

### Initial Setup

```bash
# 1. Set up Kubernetes cluster
./setup-minikube.sh
# or
./setup-kind.sh

# 2. Install infrastructure
./install-infrastructure.sh

# 3. Verify setup
./verify-setup.sh

# 4. Deploy API Gateway with JWT
./deploy-api-gateway-jwt.sh

# 5. Test feature flags
./test-feature-flags.sh
```

### Feature Flag Management

```bash
# Check current status
./toggle-feature-flag.sh status

# Enable Auth Service
./toggle-feature-flag.sh enable

# Test the change
./test-feature-flags.sh

# If issues arise, rollback
./toggle-feature-flag.sh disable
```

### Testing

```bash
# Test all components
./test-api-gateway-jwt.sh
./test-event-bus.sh
./test-service-registry.sh
./test-config-service.sh
./test-monitoring.sh

# Validate infrastructure
./validate-infrastructure.sh

# Test feature flags
./test-feature-flags.sh
```

### Cleanup

```bash
# Clean up all resources
./cleanup.sh
```

## Script Permissions

Make scripts executable:

```bash
# Linux/Mac
chmod +x *.sh

# Windows
# Scripts should already be executable
```

## Environment Variables

Common environment variables used across scripts:

- `NAMESPACE` - Kubernetes namespace (default: verifywise-dev)
- `API_GATEWAY_URL` - API Gateway URL (default: http://localhost:80)
- `KUBECONFIG` - Path to kubeconfig file

## Troubleshooting

### Script Not Found

Ensure you're in the correct directory:
```bash
cd kubernetes/microservices/scripts
```

### Permission Denied

Make the script executable:
```bash
chmod +x script-name.sh
```

### kubectl Not Found

Install kubectl:
- [kubectl Installation Guide](https://kubernetes.io/docs/tasks/tools/)

### Cluster Not Accessible

Check cluster status:
```bash
kubectl cluster-info
kubectl get nodes
```

## Related Documentation

- [Feature Flags Guide](../FEATURE_FLAGS_GUIDE.md)
- [Feature Flags Quick Reference](../FEATURE_FLAGS_QUICK_REFERENCE.md)
- [API Gateway JWT Guide](../API_GATEWAY_JWT_GUIDE.md)
- [Troubleshooting Guide](../TROUBLESHOOTING.md)
- [Quickstart Guide](../QUICKSTART.md)

## Support

For issues or questions:
1. Check the [Troubleshooting Guide](../TROUBLESHOOTING.md)
2. Review script output for error messages
3. Check Kubernetes logs
4. Contact the DevOps team
