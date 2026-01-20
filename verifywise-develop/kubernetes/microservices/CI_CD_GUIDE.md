# CI/CD Pipeline Guide

This guide explains the CI/CD pipelines for the VerifyWise microservices architecture.

## Overview

The CI/CD system consists of four main workflows:

1. **CI - Build and Test** (`ci-build-test.yml`) - Automated testing on every push/PR
2. **Docker - Build and Push** (`docker-build-push.yml`) - Build and publish container images
3. **Deploy to Kubernetes** (`deploy-kubernetes.yml`) - Deploy services to Kubernetes clusters
4. **Rollback** (`rollback.yml`) - Rollback deployments when issues occur

## Workflows

### 1. CI - Build and Test

**Trigger:** Automatically on push to `main`, `develop`, or `feature/**` branches, and on pull requests

**What it does:**
- Builds and tests Backend (Node.js/TypeScript)
- Builds and tests Frontend (React/TypeScript)
- Builds and tests EvalServer (Python/FastAPI)
- Runs infrastructure property tests
- Performs security scanning with Trivy
- Uploads test coverage to Codecov

**Jobs:**
- `backend-test` - Tests the Servers component
- `frontend-test` - Tests the Clients component
- `evalserver-test` - Tests the EvalServer component
- `infrastructure-test` - Runs property-based tests for infrastructure
- `security-scan` - Scans codebase for vulnerabilities

**Required Secrets:**
- None (uses GitHub token automatically)

**Example:**
```bash
# Triggered automatically on:
git push origin feature/new-feature
git push origin develop
git push origin main
```

### 2. Docker - Build and Push Images

**Trigger:** 
- Automatically on push to `main` or `develop` branches
- Automatically on version tags (`v*.*.*`)
- Manually via workflow dispatch

**What it does:**
- Builds Docker images for Backend, Frontend, and EvalServer
- Pushes images to GitHub Container Registry (ghcr.io)
- Tags images with branch name, SHA, and semantic version
- Scans images for vulnerabilities
- Caches layers for faster builds

**Jobs:**
- `build-backend` - Builds backend Docker image
- `build-frontend` - Builds frontend Docker image
- `build-evalserver` - Builds evalserver Docker image
- `scan-images` - Scans all images for vulnerabilities

**Image Tags:**
- `latest` - Latest build from main branch
- `develop` - Latest build from develop branch
- `v1.2.3` - Semantic version tags
- `main-abc123` - Branch name + commit SHA

**Required Secrets:**
- `GITHUB_TOKEN` (automatically provided)

**Example:**
```bash
# Automatic trigger on push
git push origin main

# Automatic trigger on tag
git tag v1.0.0
git push origin v1.0.0

# Manual trigger via GitHub UI
# Go to Actions → Docker - Build and Push → Run workflow
```

### 3. Deploy to Kubernetes

**Trigger:** Manual via workflow dispatch

**What it does:**
- Deploys infrastructure components (API Gateway, Event Bus, Service Registry, etc.)
- Deploys application services (Backend, Frontend, EvalServer)
- Supports multiple environments (dev, staging, prod)
- Performs rolling updates with zero downtime
- Verifies deployment health

**Jobs:**
- `deploy-infrastructure` - Deploys core infrastructure
- `deploy-backend` - Deploys backend service
- `deploy-frontend` - Deploys frontend service
- `deploy-evalserver` - Deploys evalserver service
- `verify-deployment` - Runs post-deployment checks

**Parameters:**
- `environment` - Target environment (dev/staging/prod)
- `service` - Service to deploy (all/infrastructure/backend/frontend/evalserver)
- `image_tag` - Image tag to deploy (optional, defaults to latest)

**Required Secrets:**
- `KUBE_CONFIG` - Kubernetes configuration for the target cluster
- `backend-secrets` - Backend service secrets (DB credentials, JWT secret, etc.)
- `evalserver-secrets` - EvalServer secrets (database URL, etc.)

**Example:**
```bash
# Deploy via GitHub UI:
# 1. Go to Actions → Deploy to Kubernetes → Run workflow
# 2. Select environment: dev
# 3. Select service: all
# 4. Leave image_tag empty for latest
# 5. Click "Run workflow"

# Or use GitHub CLI:
gh workflow run deploy-kubernetes.yml \
  -f environment=dev \
  -f service=all \
  -f image_tag=v1.0.0
```

### 4. Rollback Deployment

**Trigger:** Manual via workflow dispatch

**What it does:**
- Rolls back deployments to previous versions
- Supports rolling back individual services or all services
- Verifies rollback success
- Runs health checks
- Generates rollback report
- Special emergency rollback for production with extended monitoring

**Jobs:**
- `rollback` - Performs the rollback operation
- `emergency-rollback` - Additional verification for production rollbacks

**Parameters:**
- `environment` - Target environment (dev/staging/prod)
- `service` - Service to rollback (backend/frontend/evalserver/all)
- `revision` - Specific revision to rollback to (optional, defaults to previous)

**Required Secrets:**
- `KUBE_CONFIG` - Kubernetes configuration for the target cluster

**Example:**
```bash
# Rollback via GitHub UI:
# 1. Go to Actions → Rollback Deployment → Run workflow
# 2. Select environment: prod
# 3. Select service: backend
# 4. Leave revision empty to rollback to previous
# 5. Click "Run workflow"

# Or use GitHub CLI:
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=backend
```

## Setup Instructions

### 1. Configure Secrets

Add the following secrets to your GitHub repository:

**Repository Secrets** (Settings → Secrets and variables → Actions):

```bash
# Kubernetes Configuration
KUBE_CONFIG - Base64 encoded kubeconfig file

# Backend Secrets (create as Kubernetes secret first)
# Then reference in deployment manifests
```

**Create Kubernetes Secrets:**

```bash
# Backend secrets
kubectl create secret generic backend-secrets \
  --from-literal=db-host=postgres.verifywise-dev.svc.cluster.local \
  --from-literal=db-port=5432 \
  --from-literal=db-name=verifywise \
  --from-literal=db-user=verifywise \
  --from-literal=db-password=<your-password> \
  --from-literal=jwt-secret=<your-jwt-secret> \
  -n verifywise-dev

# EvalServer secrets
kubectl create secret generic evalserver-secrets \
  --from-literal=database-url=postgresql://user:pass@host:5432/evalserver \
  -n verifywise-dev
```

### 2. Configure Kubernetes Access

**Option A: Using kubeconfig file**

```bash
# Get your kubeconfig
cat ~/.kube/config | base64 -w 0

# Add to GitHub secrets as KUBE_CONFIG
```

**Option B: Using service account (recommended for production)**

```bash
# Create service account
kubectl create serviceaccount github-actions -n verifywise-dev

# Create role binding
kubectl create clusterrolebinding github-actions-admin \
  --clusterrole=cluster-admin \
  --serviceaccount=verifywise-dev:github-actions

# Get token
kubectl create token github-actions -n verifywise-dev --duration=87600h

# Create kubeconfig with token
# Add to GitHub secrets as KUBE_CONFIG
```

### 3. Configure Container Registry

The pipelines use GitHub Container Registry (ghcr.io) by default. No additional configuration needed - it uses the `GITHUB_TOKEN` automatically.

**To use a different registry:**

1. Update the `REGISTRY` environment variable in workflow files
2. Add registry credentials as secrets
3. Update the login action

### 4. Test the Pipelines

**Test CI Pipeline:**
```bash
# Create a test branch
git checkout -b test/ci-pipeline
git push origin test/ci-pipeline

# Check Actions tab for results
```

**Test Docker Build:**
```bash
# Push to develop
git checkout develop
git push origin develop

# Check Actions tab and Container Registry
```

**Test Deployment:**
```bash
# Use workflow dispatch in GitHub UI
# Start with dev environment
```

## Deployment Strategy

### Development Environment

- **Trigger:** Automatic on push to `develop` branch
- **Image Tag:** `develop`
- **Replicas:** 1-2 per service
- **Resources:** Minimal (for cost savings)

### Staging Environment

- **Trigger:** Manual deployment
- **Image Tag:** Specific version tag (e.g., `v1.0.0-rc1`)
- **Replicas:** 2 per service
- **Resources:** Production-like

### Production Environment

- **Trigger:** Manual deployment with approval
- **Image Tag:** Stable version tag (e.g., `v1.0.0`)
- **Replicas:** 3+ per service
- **Resources:** Full production resources
- **Strategy:** Rolling update with health checks

## Rollback Strategy

### When to Rollback

- Deployment failures
- Critical bugs discovered post-deployment
- Performance degradation
- Security issues

### Rollback Process

1. **Identify the issue** - Check logs, metrics, alerts
2. **Trigger rollback** - Use rollback workflow
3. **Verify rollback** - Check health, run smoke tests
4. **Investigate** - Analyze what went wrong
5. **Fix and redeploy** - Address the issue and deploy again

### Rollback Scenarios

**Scenario 1: Single service issue**
```bash
# Rollback just the problematic service
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=backend
```

**Scenario 2: Multiple services affected**
```bash
# Rollback all services
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=all
```

**Scenario 3: Rollback to specific version**
```bash
# Rollback to a specific revision
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=backend \
  -f revision=3
```

## Monitoring and Alerts

### Deployment Monitoring

Monitor these metrics during and after deployment:

- **Pod Status** - All pods should be Running
- **Readiness Checks** - All pods should pass readiness probes
- **Error Rates** - Should remain stable or decrease
- **Response Times** - Should remain within acceptable range
- **Resource Usage** - CPU and memory should be within limits

### Automated Checks

The pipelines include automated checks:

- ✅ Pod rollout status
- ✅ Health endpoint checks
- ✅ Service availability
- ✅ Log analysis (errors/warnings)

### Manual Verification

After deployment, manually verify:

1. **Functional Tests** - Key user workflows work
2. **Integration Tests** - Services communicate correctly
3. **Performance Tests** - Response times are acceptable
4. **Security Tests** - No new vulnerabilities introduced

## Troubleshooting

### Common Issues

**Issue: Deployment stuck in "Pending" state**
```bash
# Check pod events
kubectl describe pod <pod-name> -n verifywise-dev

# Common causes:
# - Insufficient resources
# - Image pull errors
# - Volume mount issues
```

**Issue: Image pull errors**
```bash
# Verify image exists
docker pull ghcr.io/<org>/verifywise-backend:latest

# Check image pull secrets
kubectl get secrets -n verifywise-dev
```

**Issue: Health checks failing**
```bash
# Check pod logs
kubectl logs <pod-name> -n verifywise-dev

# Check health endpoint
kubectl exec <pod-name> -n verifywise-dev -- curl http://localhost:3000/health
```

**Issue: Rollback fails**
```bash
# Check rollout history
kubectl rollout history deployment/backend -n verifywise-dev

# Manual rollback
kubectl rollout undo deployment/backend -n verifywise-dev
```

### Getting Help

1. Check workflow logs in GitHub Actions
2. Check Kubernetes pod logs: `kubectl logs <pod-name> -n <namespace>`
3. Check pod events: `kubectl describe pod <pod-name> -n <namespace>`
4. Review deployment status: `kubectl get deployments -n <namespace>`
5. Check service endpoints: `kubectl get services -n <namespace>`

## Best Practices

### 1. Version Tagging

Use semantic versioning for releases:
```bash
git tag v1.0.0
git push origin v1.0.0
```

### 2. Feature Branches

Create feature branches for new work:
```bash
git checkout -b feature/new-feature
# Make changes
git push origin feature/new-feature
# Create PR to develop
```

### 3. Testing Before Deployment

Always test in dev/staging before production:
```
develop → dev environment → staging environment → production
```

### 4. Gradual Rollouts

For production, consider:
- Deploy to a subset of pods first
- Monitor for issues
- Gradually increase traffic
- Full rollout only after verification

### 5. Backup Before Deployment

Always have a rollback plan:
- Know the current version
- Verify rollback procedure works
- Have monitoring in place
- Keep previous versions available

## Requirements Validation

This CI/CD implementation satisfies:

✅ **Requirement 9.4** - Independent deployment of each microservice
- Each service can be deployed independently via the `service` parameter
- Rolling updates ensure zero-downtime deployments

✅ **Requirement 9.5** - Automatic rollback on deployment failure
- Rollback workflow provides manual and automated rollback
- Health checks verify deployment success
- Emergency rollback for production with extended monitoring

Additional features:
- Automated testing on every commit
- Docker image building and scanning
- Multi-environment support (dev/staging/prod)
- Security scanning with Trivy
- Comprehensive deployment verification
- Detailed rollback reporting

## Next Steps

1. ✅ Set up GitHub secrets
2. ✅ Configure Kubernetes access
3. ✅ Test CI pipeline with a feature branch
4. ✅ Test Docker build pipeline
5. ✅ Deploy to dev environment
6. ✅ Test rollback procedure
7. ✅ Deploy to staging
8. ✅ Deploy to production

For more information, see:
- [Kubernetes Deployment Guide](./README.md)
- [API Gateway Deployment](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Troubleshooting Guide](./TROUBLESHOOTING.md)
