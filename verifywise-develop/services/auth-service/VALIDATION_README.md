# Auth Service Validation - Quick Start

## Overview

This guide helps you quickly validate the Auth Service for Task 18 checkpoint.

## Prerequisites Check

Before running validation, ensure you have:

- [ ] **Kubernetes Cluster**: Running and accessible
- [ ] **kubectl**: Installed and configured
- [ ] **curl**: Installed for API testing
- [ ] **jq**: Installed for JSON parsing (optional)
- [ ] **Auth Service**: Deployed to Kubernetes

## Quick Setup

### 1. Check Kubernetes Cluster

```bash
# Check if kubectl is working
kubectl cluster-info

# Check if namespace exists
kubectl get namespace verifywise-services

# If namespace doesn't exist, create it
kubectl create namespace verifywise-services
```

### 2. Deploy Auth Service (if not already deployed)

**Linux/macOS**:
```bash
cd verifywise-develop/services/auth-service
./scripts/deploy-k8s.sh
```

**Windows**:
```cmd
cd verifywise-develop\services\auth-service
scripts\deploy-k8s.bat
```

### 3. Verify Deployment

```bash
# Check if Auth Service is running
kubectl get all -n verifywise-services -l app=auth-service

# Check pod logs
kubectl logs -f deployment/auth-service -n verifywise-services
```

## Running Validation

### Automated Validation

**Linux/macOS**:
```bash
cd verifywise-develop/services/auth-service
./scripts/validate-auth-service.sh
```

**Windows**:
```cmd
cd verifywise-develop\services\auth-service
scripts\validate-auth-service.bat
```

### Manual Validation

If automated validation fails or you want to test manually:

#### 1. Port Forward to Service

```bash
kubectl port-forward -n verifywise-services service/auth-service 3001:3001
```

Keep this terminal open and open a new terminal for testing.

#### 2. Test Health Endpoint

```bash
curl http://localhost:3001/health
```

Expected: `{"status":"ok"}` or similar

#### 3. Test User Registration

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "firstName": "Test",
    "lastName": "User"
  }'
```

Expected: HTTP 201 with user object and token

#### 4. Test Login

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!"
  }'
```

Expected: HTTP 200 with access token and refresh token

#### 5. Test Authenticated Request

```bash
# Save the access token from login response
ACCESS_TOKEN="your-token-here"

curl -X GET http://localhost:3001/api/users \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

Expected: HTTP 200 with list of users

## Validation Checklist

Use this checklist to manually verify each requirement:

### ✅ User Registration Flow
- [ ] Can register new user with email/password
- [ ] Password is hashed (not stored in plain text)
- [ ] User ID is returned
- [ ] Duplicate email is rejected

### ✅ Login Flow with JWT Tokens
- [ ] Can login with valid credentials
- [ ] Access token is returned
- [ ] Refresh token is returned
- [ ] Token has valid JWT format (3 parts)
- [ ] Invalid credentials are rejected
- [ ] Token refresh works

### ✅ OAuth2 Flows
- [ ] Google OAuth2 endpoint exists
- [ ] Microsoft OAuth2 endpoint exists
- [ ] Endpoints return appropriate errors for invalid codes

### ✅ Role Assignment and Permissions
- [ ] Can get user roles
- [ ] Can assign roles to users
- [ ] Permission checks work
- [ ] Unauthorized access is blocked

### ✅ Event Publishing
- [ ] Event bus integration is enabled
- [ ] RabbitMQ connection is configured
- [ ] Events are published on user actions
- [ ] Events appear in RabbitMQ

### ✅ Service Health and Metrics
- [ ] Health endpoint returns 200
- [ ] Readiness endpoint returns 200
- [ ] Metrics endpoint is available
- [ ] Service is registered with Consul (if enabled)
- [ ] Distributed tracing is configured

## Troubleshooting

### Problem: kubectl not found

**Solution**: Install kubectl
- **macOS**: `brew install kubectl`
- **Windows**: Download from https://kubernetes.io/docs/tasks/tools/
- **Linux**: Use package manager or download binary

### Problem: No Kubernetes cluster

**Solution**: Set up a local cluster

**Option 1: Minikube**
```bash
# Install Minikube
# macOS: brew install minikube
# Windows: choco install minikube
# Linux: See https://minikube.sigs.k8s.io/docs/start/

# Start cluster
minikube start

# Verify
kubectl cluster-info
```

**Option 2: Kind**
```bash
# Install Kind
# macOS: brew install kind
# Windows: choco install kind
# Linux: See https://kind.sigs.k8s.io/docs/user/quick-start/

# Create cluster
kind create cluster --name verifywise

# Verify
kubectl cluster-info
```

### Problem: Auth Service not deployed

**Solution**: Deploy the service
```bash
cd verifywise-develop/services/auth-service
./scripts/deploy-k8s.sh
```

### Problem: Port forward fails

**Solution**: Check if service is running
```bash
# Check service status
kubectl get service auth-service -n verifywise-services

# Check pods
kubectl get pods -n verifywise-services -l app=auth-service

# If no pods, check deployment
kubectl get deployment auth-service -n verifywise-services

# Check events for errors
kubectl get events -n verifywise-services --sort-by='.lastTimestamp'
```

### Problem: Database connection fails

**Solution**: Set up database
```bash
# Run database setup script
cd verifywise-develop/services/auth-service
./scripts/setup-database.sh

# Or deploy PostgreSQL to Kubernetes
kubectl apply -f k8s/postgres-deployment.yaml
```

### Problem: Events not publishing

**Solution**: Check RabbitMQ
```bash
# Check if RabbitMQ is running
kubectl get pods -n verifywise-services -l app=rabbitmq

# If not running, deploy RabbitMQ
cd verifywise-develop/kubernetes/microservices
./scripts/deploy-event-bus.sh

# Check Auth Service logs for RabbitMQ errors
kubectl logs -n verifywise-services deployment/auth-service | grep -i rabbitmq
```

## Expected Results

When validation is successful, you should see:

```
========================================
Test Summary
========================================

Total Tests: 20+
Passed: 20+
Failed: 0

========================================
✓ All tests passed!
========================================

Auth Service is ready for Phase 3!
```

## What to Do After Validation

1. **Mark Task Complete**: Update `.kiro/specs/microservices-architecture/tasks.md`
2. **Save Results**: Document any issues found
3. **Monitor Service**: Set up ongoing monitoring
4. **Proceed to Phase 3**: Start Notification Service extraction

## Need Help?

- **Detailed Guide**: See [TASK_18_VALIDATION_GUIDE.md](./TASK_18_VALIDATION_GUIDE.md)
- **Deployment Help**: See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
- **General Info**: See [README.md](./README.md)
- **Troubleshooting**: See [TASK_18_VALIDATION_GUIDE.md#troubleshooting](./TASK_18_VALIDATION_GUIDE.md#troubleshooting)

## Quick Reference Commands

```bash
# Check deployment status
kubectl get all -n verifywise-services -l app=auth-service

# View logs
kubectl logs -f deployment/auth-service -n verifywise-services

# Port forward
kubectl port-forward -n verifywise-services service/auth-service 3001:3001

# Test health
curl http://localhost:3001/health

# Run validation
./scripts/validate-auth-service.sh

# Deploy service
./scripts/deploy-k8s.sh

# Setup database
./scripts/setup-database.sh
```

---

**Quick Start Version**: 1.0  
**Last Updated**: 2025-01-15  
**Task**: 18 - Checkpoint: Validate Auth Service
