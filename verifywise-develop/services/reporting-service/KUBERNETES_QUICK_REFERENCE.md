# Reporting Service - Kubernetes Quick Reference

Quick reference for managing the Reporting Service in Kubernetes.

## 🚀 Deployment Commands

### Build and Deploy
```bash
# Build and push image
./scripts/build-and-push.sh

# Deploy to Kubernetes
./scripts/deploy-k8s.sh

# Test deployment
./scripts/test-deployment.sh
```

### Manual Deployment
```bash
# Apply manifests
kubectl apply -f k8s/deployment.yaml -n verifywise-dev

# Check rollout status
kubectl rollout status deployment/reporting-service -n verifywise-dev
```

## 📊 Monitoring Commands

### Pod Status
```bash
# Get pods
kubectl get pods -l app=reporting-service -n verifywise-dev

# Describe pod
kubectl describe pod <pod-name> -n verifywise-dev

# Pod logs
kubectl logs -l app=reporting-service -n verifywise-dev --tail=100

# Follow logs
kubectl logs -f -l app=reporting-service -n verifywise-dev
```

### Service Status
```bash
# Get service
kubectl get svc reporting-service -n verifywise-dev

# Get endpoints
kubectl get endpoints reporting-service -n verifywise-dev

# Describe service
kubectl describe svc reporting-service -n verifywise-dev
```

### Deployment Status
```bash
# Get deployment
kubectl get deployment reporting-service -n verifywise-dev

# Describe deployment
kubectl describe deployment reporting-service -n verifywise-dev

# Get replica sets
kubectl get rs -l app=reporting-service -n verifywise-dev
```

## 🔧 Management Commands

### Scaling
```bash
# Scale manually
kubectl scale deployment reporting-service --replicas=3 -n verifywise-dev

# Check HPA
kubectl get hpa reporting-service-hpa -n verifywise-dev

# Describe HPA
kubectl describe hpa reporting-service-hpa -n verifywise-dev
```

### Updates
```bash
# Update image
kubectl set image deployment/reporting-service reporting-service=verifywise/reporting-service:v1.1.0 -n verifywise-dev

# Check rollout
kubectl rollout status deployment/reporting-service -n verifywise-dev

# Rollback
kubectl rollout undo deployment/reporting-service -n verifywise-dev
```

### Configuration
```bash
# Get configmap
kubectl get configmap reporting-service-config -n verifywise-dev -o yaml

# Get secrets
kubectl get secret reporting-service-secrets -n verifywise-dev -o yaml

# Edit configmap
kubectl edit configmap reporting-service-config -n verifywise-dev
```

## 🔍 Debugging Commands

### Pod Debugging
```bash
# Execute shell in pod
kubectl exec -it <pod-name> -n verifywise-dev -- /bin/sh

# Port forward for local access
kubectl port-forward svc/reporting-service 3008:3008 -n verifywise-dev

# Copy files from pod
kubectl cp <pod-name>:/app/logs/app.log ./app.log -n verifywise-dev
```

### Network Debugging
```bash
# Test connectivity from debug pod
kubectl run debug-pod --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- sh

# Test service connectivity
kubectl run test-curl --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- \
  curl -f http://reporting-service:3008/health

# Check DNS resolution
kubectl run test-dns --image=busybox --rm -it --restart=Never -n verifywise-dev -- \
  nslookup reporting-service
```

### Resource Usage
```bash
# Check resource usage
kubectl top pods -l app=reporting-service -n verifywise-dev

# Check node resources
kubectl top nodes

# Describe node
kubectl describe node <node-name>
```

## 🏥 Health Checks

### Service Health
```bash
# Health check via port-forward
kubectl port-forward svc/reporting-service 3008:3008 -n verifywise-dev &
curl http://localhost:3008/health

# Health check from pod
kubectl exec <pod-name> -n verifywise-dev -- curl -f http://localhost:3008/health

# Metrics endpoint
curl http://localhost:3008/metrics
```

### API Testing
```bash
# Test dashboard endpoint (requires auth)
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:3008/api/dashboard/executive

# Test reports endpoint
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:3008/api/reports

# Test activity logs
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:3008/api/activity-logs
```

## 🔐 Security Commands

### Secrets Management
```bash
# Create secret
kubectl create secret generic reporting-service-secrets \
  --from-literal=db-password=secure_password \
  --from-literal=jwt-secret=jwt_secret_key \
  -n verifywise-dev

# Update secret
kubectl patch secret reporting-service-secrets -n verifywise-dev \
  -p='{"data":{"db-password":"bmV3X3Bhc3N3b3Jk"}}'  # base64 encoded

# View secret (base64 encoded)
kubectl get secret reporting-service-secrets -n verifywise-dev -o yaml
```

### RBAC
```bash
# Check service account
kubectl get serviceaccount -n verifywise-dev

# Check role bindings
kubectl get rolebinding -n verifywise-dev

# Describe RBAC
kubectl describe rolebinding <binding-name> -n verifywise-dev
```

## 📈 Performance Monitoring

### Metrics
```bash
# Get HPA metrics
kubectl get hpa reporting-service-hpa -n verifywise-dev -o yaml

# Check resource quotas
kubectl get resourcequota -n verifywise-dev

# Pod resource usage
kubectl top pods -l app=reporting-service -n verifywise-dev --sort-by=memory
```

### Events
```bash
# Get events
kubectl get events -n verifywise-dev --sort-by='.lastTimestamp'

# Filter events for service
kubectl get events -n verifywise-dev --field-selector involvedObject.name=reporting-service
```

## 🔄 Lifecycle Management

### Restart
```bash
# Restart deployment (rolling restart)
kubectl rollout restart deployment/reporting-service -n verifywise-dev

# Delete pod (will be recreated)
kubectl delete pod <pod-name> -n verifywise-dev
```

### Cleanup
```bash
# Delete deployment
kubectl delete deployment reporting-service -n verifywise-dev

# Delete service
kubectl delete svc reporting-service -n verifywise-dev

# Delete all resources
kubectl delete -f k8s/deployment.yaml -n verifywise-dev

# Delete namespace (careful!)
kubectl delete namespace verifywise-dev
```

## 🚨 Emergency Procedures

### Service Down
```bash
# Check pod status
kubectl get pods -l app=reporting-service -n verifywise-dev

# Check recent events
kubectl get events -n verifywise-dev --sort-by='.lastTimestamp' | tail -20

# Check logs for errors
kubectl logs -l app=reporting-service -n verifywise-dev --tail=50 | grep -i error

# Restart if needed
kubectl rollout restart deployment/reporting-service -n verifywise-dev
```

### High Resource Usage
```bash
# Check resource usage
kubectl top pods -l app=reporting-service -n verifywise-dev

# Scale up if needed
kubectl scale deployment reporting-service --replicas=5 -n verifywise-dev

# Check HPA status
kubectl describe hpa reporting-service-hpa -n verifywise-dev
```

### Database Issues
```bash
# Check database connectivity from pod
kubectl exec <pod-name> -n verifywise-dev -- nc -zv postgres-service 5432

# Check database logs
kubectl logs -l app=postgres -n verifywise-dev

# Test database connection
kubectl exec <pod-name> -n verifywise-dev -- \
  psql -h postgres-service -U reporting_user -d reporting_db -c "SELECT 1;"
```

## 📋 Common Troubleshooting

### Pod Won't Start
1. Check pod description: `kubectl describe pod <pod-name> -n verifywise-dev`
2. Check logs: `kubectl logs <pod-name> -n verifywise-dev`
3. Verify image exists: `docker pull verifywise/reporting-service:latest`
4. Check secrets and configmaps

### Service Not Accessible
1. Check service: `kubectl get svc reporting-service -n verifywise-dev`
2. Check endpoints: `kubectl get endpoints reporting-service -n verifywise-dev`
3. Test from another pod: `kubectl run test-pod --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- curl http://reporting-service:3008/health`

### High Memory/CPU Usage
1. Check metrics: `kubectl top pods -l app=reporting-service -n verifywise-dev`
2. Check HPA: `kubectl get hpa reporting-service-hpa -n verifywise-dev`
3. Scale if needed: `kubectl scale deployment reporting-service --replicas=<number> -n verifywise-dev`

## 📚 Useful Aliases

Add these to your shell profile for quick access:

```bash
# Kubernetes aliases for reporting service
alias k='kubectl'
alias kgp='kubectl get pods -l app=reporting-service -n verifywise-dev'
alias kgs='kubectl get svc reporting-service -n verifywise-dev'
alias kgd='kubectl get deployment reporting-service -n verifywise-dev'
alias kl='kubectl logs -l app=reporting-service -n verifywise-dev'
alias kpf='kubectl port-forward svc/reporting-service 3008:3008 -n verifywise-dev'
alias kdp='kubectl describe pod'
alias kds='kubectl describe svc reporting-service -n verifywise-dev'
alias kdd='kubectl describe deployment reporting-service -n verifywise-dev'
```

## 🔗 Related Resources

- [Deployment Guide](./DEPLOYMENT_GUIDE.md)
- [Service Documentation](./README.md)
- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [kubectl Cheat Sheet](https://kubernetes.io/docs/reference/kubectl/cheatsheet/)