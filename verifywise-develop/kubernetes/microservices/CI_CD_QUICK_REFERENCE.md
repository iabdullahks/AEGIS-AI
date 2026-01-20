# CI/CD Quick Reference

Quick commands and workflows for common CI/CD operations.

## Quick Commands

### Deploy to Development
```bash
gh workflow run deploy-kubernetes.yml \
  -f environment=dev \
  -f service=all
```

### Deploy Specific Service to Staging
```bash
gh workflow run deploy-kubernetes.yml \
  -f environment=staging \
  -f service=backend \
  -f image_tag=v1.0.0
```

### Deploy to Production
```bash
gh workflow run deploy-kubernetes.yml \
  -f environment=prod \
  -f service=all \
  -f image_tag=v1.0.0
```

### Rollback Production
```bash
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=backend
```

### Rollback to Specific Revision
```bash
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=backend \
  -f revision=3
```

## Workflow Status

### Check Workflow Runs
```bash
# List recent workflow runs
gh run list --workflow=deploy-kubernetes.yml

# Watch a specific run
gh run watch <run-id>

# View run logs
gh run view <run-id> --log
```

### Check Deployment Status
```bash
# Check all deployments
kubectl get deployments -n verifywise-dev

# Check specific deployment
kubectl get deployment backend -n verifywise-dev

# Check rollout status
kubectl rollout status deployment/backend -n verifywise-dev

# Check rollout history
kubectl rollout history deployment/backend -n verifywise-dev
```

## Image Management

### List Available Images
```bash
# List all images
gh api /user/packages/container/verifywise-backend/versions

# Pull specific image
docker pull ghcr.io/<org>/verifywise-backend:v1.0.0
```

### Build Images Locally
```bash
# Backend
docker build -t verifywise-backend:local ./verifywise-develop/Servers

# Frontend
docker build -t verifywise-frontend:local ./verifywise-develop/Clients

# EvalServer
docker build -t verifywise-evalserver:local ./verifywise-develop/EvalServer
```

## Secrets Management

### Create Kubernetes Secrets
```bash
# Backend secrets
kubectl create secret generic backend-secrets \
  --from-literal=db-host=postgres \
  --from-literal=db-port=5432 \
  --from-literal=db-name=verifywise \
  --from-literal=db-user=verifywise \
  --from-literal=db-password=<password> \
  --from-literal=jwt-secret=<jwt-secret> \
  -n verifywise-dev

# EvalServer secrets
kubectl create secret generic evalserver-secrets \
  --from-literal=database-url=postgresql://user:pass@host:5432/db \
  -n verifywise-dev
```

### Update Secrets
```bash
# Delete and recreate
kubectl delete secret backend-secrets -n verifywise-dev
kubectl create secret generic backend-secrets \
  --from-literal=db-password=<new-password> \
  -n verifywise-dev

# Or patch
kubectl patch secret backend-secrets -n verifywise-dev \
  -p '{"data":{"db-password":"<base64-encoded-password>"}}'
```

## Troubleshooting

### Check Pod Status
```bash
# List all pods
kubectl get pods -n verifywise-dev

# Describe pod
kubectl describe pod <pod-name> -n verifywise-dev

# View logs
kubectl logs <pod-name> -n verifywise-dev

# Follow logs
kubectl logs -f <pod-name> -n verifywise-dev

# Previous logs (if pod restarted)
kubectl logs <pod-name> -n verifywise-dev --previous
```

### Debug Deployment Issues
```bash
# Check deployment events
kubectl describe deployment backend -n verifywise-dev

# Check replica set
kubectl get rs -n verifywise-dev

# Check pod events
kubectl get events -n verifywise-dev --sort-by='.lastTimestamp'
```

### Test Service Connectivity
```bash
# Port forward to service
kubectl port-forward svc/backend 3000:3000 -n verifywise-dev

# Test from another pod
kubectl run -it --rm debug --image=curlimages/curl --restart=Never -n verifywise-dev \
  -- curl http://backend:3000/health
```

### Manual Rollback
```bash
# Rollback to previous version
kubectl rollout undo deployment/backend -n verifywise-dev

# Rollback to specific revision
kubectl rollout undo deployment/backend -n verifywise-dev --to-revision=3

# Pause rollout
kubectl rollout pause deployment/backend -n verifywise-dev

# Resume rollout
kubectl rollout resume deployment/backend -n verifywise-dev
```

## Health Checks

### Check Service Health
```bash
# Backend health
kubectl exec deployment/backend -n verifywise-dev -- curl http://localhost:3000/health

# Frontend health
kubectl exec deployment/frontend -n verifywise-dev -- curl http://localhost:80/

# EvalServer health
kubectl exec deployment/evalserver -n verifywise-dev -- curl http://localhost:8000/health
```

### Check Infrastructure Health
```bash
# API Gateway
kubectl get pods -n verifywise-dev -l app=api-gateway

# RabbitMQ
kubectl get pods -n verifywise-dev -l app=rabbitmq

# Consul
kubectl get pods -n verifywise-dev -l app=consul

# Prometheus
kubectl get pods -n verifywise-dev -l app=prometheus
```

## Monitoring

### View Metrics
```bash
# Port forward to Grafana
kubectl port-forward svc/grafana 3000:3000 -n verifywise-dev

# Port forward to Prometheus
kubectl port-forward svc/prometheus 9090:9090 -n verifywise-dev

# Port forward to RabbitMQ Management
kubectl port-forward svc/rabbitmq 15672:15672 -n verifywise-dev
```

### Check Resource Usage
```bash
# Pod resource usage
kubectl top pods -n verifywise-dev

# Node resource usage
kubectl top nodes

# Deployment resource usage
kubectl top deployment backend -n verifywise-dev
```

## Common Workflows

### Deploy New Feature
```bash
# 1. Create feature branch
git checkout -b feature/new-feature

# 2. Make changes and commit
git add .
git commit -m "Add new feature"

# 3. Push and create PR
git push origin feature/new-feature

# 4. CI runs automatically on PR

# 5. Merge to develop
# CI builds and pushes develop image

# 6. Deploy to dev
gh workflow run deploy-kubernetes.yml \
  -f environment=dev \
  -f service=backend \
  -f image_tag=develop

# 7. Test in dev

# 8. Create release tag
git tag v1.1.0
git push origin v1.1.0

# 9. Deploy to staging
gh workflow run deploy-kubernetes.yml \
  -f environment=staging \
  -f service=backend \
  -f image_tag=v1.1.0

# 10. Test in staging

# 11. Deploy to production
gh workflow run deploy-kubernetes.yml \
  -f environment=prod \
  -f service=backend \
  -f image_tag=v1.1.0
```

### Hotfix Production Issue
```bash
# 1. Create hotfix branch
git checkout -b hotfix/critical-bug

# 2. Fix and commit
git add .
git commit -m "Fix critical bug"

# 3. Push and merge
git push origin hotfix/critical-bug

# 4. Tag hotfix
git tag v1.0.1
git push origin v1.0.1

# 5. Deploy to production
gh workflow run deploy-kubernetes.yml \
  -f environment=prod \
  -f service=backend \
  -f image_tag=v1.0.1

# 6. Monitor deployment
kubectl rollout status deployment/backend -n verifywise-prod

# 7. If issues, rollback
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=backend
```

### Scale Services
```bash
# Scale up
kubectl scale deployment backend --replicas=5 -n verifywise-dev

# Scale down
kubectl scale deployment backend --replicas=2 -n verifywise-dev

# Auto-scale
kubectl autoscale deployment backend \
  --min=2 --max=10 --cpu-percent=80 \
  -n verifywise-dev
```

## Environment Variables

### Common Environment Variables
```bash
# Set namespace
export NAMESPACE=verifywise-dev

# Set context
kubectl config use-context <context-name>

# Use in commands
kubectl get pods -n $NAMESPACE
```

## Useful Aliases

Add to your `.bashrc` or `.zshrc`:

```bash
# Kubectl aliases
alias k='kubectl'
alias kgp='kubectl get pods'
alias kgs='kubectl get services'
alias kgd='kubectl get deployments'
alias kdp='kubectl describe pod'
alias kl='kubectl logs'
alias klf='kubectl logs -f'

# Namespace-specific
alias kdev='kubectl -n verifywise-dev'
alias kstaging='kubectl -n verifywise-staging'
alias kprod='kubectl -n verifywise-prod'

# GitHub CLI aliases
alias ghw='gh workflow'
alias ghr='gh run'
```

## Emergency Procedures

### Production Down
```bash
# 1. Check status
kubectl get pods -n verifywise-prod

# 2. Check logs
kubectl logs -l app=backend -n verifywise-prod --tail=100

# 3. Immediate rollback
gh workflow run rollback.yml \
  -f environment=prod \
  -f service=all

# 4. Monitor rollback
kubectl rollout status deployment/backend -n verifywise-prod
kubectl rollout status deployment/frontend -n verifywise-prod
kubectl rollout status deployment/evalserver -n verifywise-prod

# 5. Verify health
kubectl exec deployment/backend -n verifywise-prod -- curl http://localhost:3000/health
```

### Database Connection Issues
```bash
# 1. Check secrets
kubectl get secret backend-secrets -n verifywise-prod -o yaml

# 2. Test database connectivity
kubectl run -it --rm psql --image=postgres:15 --restart=Never -n verifywise-prod \
  -- psql -h <db-host> -U <db-user> -d <db-name>

# 3. Update secrets if needed
kubectl delete secret backend-secrets -n verifywise-prod
kubectl create secret generic backend-secrets \
  --from-literal=db-host=<new-host> \
  -n verifywise-prod

# 4. Restart pods
kubectl rollout restart deployment/backend -n verifywise-prod
```

## Resources

- [Full CI/CD Guide](./CI_CD_GUIDE.md)
- [Kubernetes Deployment Guide](./README.md)
- [Troubleshooting Guide](./TROUBLESHOOTING.md)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Kubernetes Documentation](https://kubernetes.io/docs/)
