# Microservices Infrastructure Setup

This directory contains Kubernetes infrastructure setup for the VerifyWise microservices architecture migration.

## Overview

The infrastructure supports:
- Multiple environments (dev, staging, production)
- Service mesh capabilities
- API Gateway
- Event Bus (RabbitMQ/Kafka)
- Service Registry (Consul)
- Configuration Service
- Monitoring and observability

## Prerequisites

- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl CLI tool (v1.20+)
- Helm 3.x (for installing infrastructure components)
- Docker (for local development)

## Quick Start

### Option 1: Local Development with Minikube

```bash
# Start Minikube cluster
./scripts/setup-minikube.sh

# Set up namespaces and RBAC
kubectl apply -f infrastructure/namespaces.yaml
kubectl apply -f infrastructure/rbac.yaml

# Install infrastructure components
./scripts/install-infrastructure.sh

# Verify installation
kubectl get pods --all-namespaces
```

### Option 2: Local Development with Kind

```bash
# Create Kind cluster
./scripts/setup-kind.sh

# Set up namespaces and RBAC
kubectl apply -f infrastructure/namespaces.yaml
kubectl apply -f infrastructure/rbac.yaml

# Install infrastructure components
./scripts/install-infrastructure.sh

# Verify installation
kubectl get pods --all-namespaces
```

### Option 3: Cloud Provider (EKS/GKE/AKS)

See [CLOUD_SETUP.md](./CLOUD_SETUP.md) for cloud-specific instructions.

## Directory Structure

```
microservices/
├── infrastructure/          # Core infrastructure manifests
│   ├── namespaces.yaml     # Namespace definitions
│   ├── rbac.yaml           # RBAC roles and bindings
│   ├── api-gateway-configmap.yaml      # API Gateway config (dev)
│   ├── api-gateway-deployment.yaml     # API Gateway deployment (dev)
│   ├── api-gateway-staging.yaml        # API Gateway (staging)
│   ├── api-gateway-prod.yaml           # API Gateway (production)
│   ├── API_GATEWAY_README.md           # API Gateway documentation
│   ├── event-bus-rabbitmq.yaml         # RabbitMQ Event Bus deployment
│   ├── event-bus-setup.yaml            # Event Bus configuration job
│   ├── EVENT_BUS_README.md             # Event Bus documentation
│   ├── service-registry-consul.yaml    # Consul Service Registry deployment
│   ├── service-registry-setup.yaml     # Service Registry configuration
│   ├── SERVICE_REGISTRY_README.md      # Service Registry documentation
│   ├── service-accounts.yaml
│   └── network-policies.yaml
├── scripts/                # Setup and utility scripts
│   ├── setup-minikube.sh
│   ├── setup-kind.sh
│   ├── install-infrastructure.sh
│   ├── deploy-api-gateway.sh           # Deploy API Gateway
│   ├── test-api-gateway.sh             # Test API Gateway
│   ├── deploy-event-bus.sh             # Deploy Event Bus
│   ├── test-event-bus.sh               # Test Event Bus
│   ├── deploy-service-registry.sh      # Deploy Service Registry
│   ├── test-service-registry.sh        # Test Service Registry
│   └── cleanup.sh
├── services/               # Individual microservice deployments
│   ├── auth-service/
│   ├── project-service/
│   └── ...
├── tests/                  # Integration tests
│   ├── api-gateway.integration.test.ts
│   ├── event-bus.property.test.ts
│   └── ...
├── API_GATEWAY_DEPLOYMENT_GUIDE.md     # Detailed API Gateway guide
├── EVENT_BUS_DEPLOYMENT_GUIDE.md       # Detailed Event Bus guide
├── SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md # Detailed Service Registry guide
├── SERVICE_REGISTRY_QUICK_REFERENCE.md  # Quick reference for Service Registry
├── CI_CD_GUIDE.md                      # CI/CD pipeline guide
├── CI_CD_QUICK_REFERENCE.md            # CI/CD quick reference
└── README.md
```

## Namespaces

The setup creates three namespaces:

- `verifywise-dev` - Development environment
- `verifywise-staging` - Staging environment
- `verifywise-prod` - Production environment

Each namespace is isolated with network policies and resource quotas.

## RBAC Configuration

Service accounts are created for:
- Microservices (read/write access to own resources)
- Infrastructure services (elevated permissions)
- Monitoring services (read-only access)
- CI/CD pipelines (deployment permissions)

## Next Steps

1. Review and customize infrastructure configurations
2. Set up secrets for each environment
3. Deploy infrastructure components (including API Gateway)
4. Deploy microservices (see Phase 2+ in tasks.md)

## API Gateway

The API Gateway is deployed as part of the infrastructure setup. It provides:
- Single entry point for all client requests
- Path-based routing to microservices
- Rate limiting and CORS configuration
- Health check endpoints
- Load balancing

For detailed information, see:
- [API Gateway README](infrastructure/API_GATEWAY_README.md)
- [API Gateway Deployment Guide](API_GATEWAY_DEPLOYMENT_GUIDE.md)

Quick deploy:
```bash
cd scripts
./deploy-api-gateway.sh dev
./test-api-gateway.sh dev
```

## Event Bus

The Event Bus (RabbitMQ) enables asynchronous, event-driven communication between microservices. It provides:
- Topic-based event routing
- Dead letter queues for failed messages
- At-least-once delivery guarantees
- Management UI for monitoring
- Prometheus metrics integration

For detailed information, see:
- [Event Bus README](infrastructure/EVENT_BUS_README.md)
- [Event Bus Deployment Guide](EVENT_BUS_DEPLOYMENT_GUIDE.md)

Quick deploy:
```bash
cd scripts
./deploy-event-bus.sh
./test-event-bus.sh
```

Access Management UI:
```bash
kubectl port-forward -n verifywise-dev svc/rabbitmq 15672:15672
# Open http://localhost:15672
```

## Service Registry

The Service Registry (Consul) provides service discovery and health monitoring for microservices. It enables:
- Dynamic service registration and discovery
- Health check monitoring
- DNS-based service discovery
- Service mesh capabilities
- Web UI for management
- Prometheus metrics integration

For detailed information, see:
- [Service Registry README](infrastructure/SERVICE_REGISTRY_README.md)
- [Service Registry Deployment Guide](SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md)
- [Service Registry Quick Reference](SERVICE_REGISTRY_QUICK_REFERENCE.md)

Quick deploy:
```bash
cd scripts
./deploy-service-registry.sh
./test-service-registry.sh
```

Access Consul UI:
```bash
# For Minikube
minikube service consul-ui -n verifywise-dev

# For Kind/Other
kubectl port-forward -n verifywise-dev svc/consul-ui 8500:8500
# Open http://localhost:8500
```

Service endpoints:
- HTTP API: `consul.verifywise-dev.svc.cluster.local:8500`
- DNS: `consul.verifywise-dev.svc.cluster.local:8600`

## Infrastructure Validation (Task 8)

After deploying all infrastructure components, validate that everything is working correctly:

```bash
cd scripts
./validate-infrastructure.sh
```

This comprehensive validation script checks:
- All infrastructure components are running
- Service registration and discovery is functional
- Event bus message delivery works
- Configuration retrieval is operational
- Monitoring and logging collection is active

For detailed information, see:
- [Task 8 README](TASK_8_README.md) - Task overview and instructions
- [Infrastructure Validation Guide](INFRASTRUCTURE_VALIDATION_GUIDE.md) - Comprehensive validation guide
- [Task 8 Validation Summary](TASK_8_VALIDATION_SUMMARY.md) - Implementation summary

Expected output:
```
==========================================
Validation Summary
==========================================

Total Checks: 30
Passed: 30
Failed: 0
Warnings: 0

✓ All infrastructure components are validated!

Infrastructure is ready for Phase 2: Extract Auth Service
```

## Documentation

### Getting Started
- [Quick Start Guide](QUICKSTART.md)
- [Setup Summary](SETUP_SUMMARY.md)
- [Cloud Setup Guide](CLOUD_SETUP.md)

### Architecture and Design
- [Architecture Overview](ARCHITECTURE_OVERVIEW.md) - Complete system architecture documentation
- [API Documentation](API_DOCUMENTATION.md) - Comprehensive API reference for all services

### Deployment and Operations
- [Comprehensive Deployment Guide](DEPLOYMENT_GUIDE_COMPREHENSIVE.md) - Complete deployment procedures for all environments
- [Monitoring and Troubleshooting Guide](MONITORING_TROUBLESHOOTING_GUIDE.md) - Comprehensive monitoring, alerting, and troubleshooting
- [Operational Runbooks](RUNBOOKS.md) - Step-by-step procedures for common operations
- [Rollback Procedures](ROLLBACK_PROCEDURES.md) - Complete rollback procedures for all scenarios

### Service-Specific Guides
- [API Gateway Deployment Guide](API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Event Bus Deployment Guide](EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Service Registry Deployment Guide](SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md)
- [Configuration Service Deployment Guide](CONFIG_SERVICE_DEPLOYMENT_GUIDE.md)
- [Monitoring Deployment Guide](MONITORING_DEPLOYMENT_GUIDE.md)

### Security and Compliance
- [Security Audit Guide](SECURITY_AUDIT_GUIDE.md)
- [Feature Flags Guide](FEATURE_FLAGS_GUIDE.md)
- [Backward Compatibility Testing](BACKWARD_COMPATIBILITY_TESTING.md)

### Testing
- [End-to-End Testing Guide](tests/E2E_TESTING_GUIDE.md)
- [Load Testing Guide](tests/load-tests/LOAD_TESTING_GUIDE.md)

### CI/CD and Automation
- [CI/CD Guide](CI_CD_GUIDE.md) - Comprehensive guide to CI/CD pipelines
- [CI/CD Quick Reference](CI_CD_QUICK_REFERENCE.md) - Quick commands and workflows

### Legacy Documentation
- [Troubleshooting Guide](TROUBLESHOOTING.md) (Basic troubleshooting - see Monitoring Guide for comprehensive procedures)

## Troubleshooting

See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for common issues and solutions.

## CI/CD Pipelines

The project includes comprehensive CI/CD pipelines for automated testing, building, and deployment. The pipelines support:
- Automated testing on every commit
- Docker image building and scanning
- Multi-environment deployment (dev, staging, prod)
- Independent service deployment
- Rollback mechanisms
- Security scanning

For detailed information, see:
- [CI/CD Guide](CI_CD_GUIDE.md) - Comprehensive guide to CI/CD pipelines
- [CI/CD Quick Reference](CI_CD_QUICK_REFERENCE.md) - Quick commands and workflows

Quick start:
```bash
# Setup CI/CD
cd scripts
./setup-cicd.sh

# Deploy to dev
gh workflow run deploy-kubernetes.yml \
  -f environment=dev \
  -f service=all

# Rollback if needed
gh workflow run rollback.yml \
  -f environment=dev \
  -f service=backend
```

### Available Workflows

1. **CI - Build and Test** - Runs automatically on push/PR
2. **Docker - Build and Push** - Builds and publishes images
3. **Deploy to Kubernetes** - Deploys services to clusters
4. **Rollback** - Rolls back deployments

See [CI/CD Guide](CI_CD_GUIDE.md) for complete documentation.
