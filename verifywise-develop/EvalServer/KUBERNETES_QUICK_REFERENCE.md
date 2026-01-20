# Evaluation Service - Kubernetes Quick Reference

Quick reference guide for common Kubernetes operations with the Evaluation Service.

## Quick Start

```bash
# Build and deploy
./scripts/build-and-push.sh
./scripts/deploy-k8s.sh
./scripts/test-deployment.sh
```

## Common Commands

### Deployment

```bash
# Deploy service
kubectl apply -f k8s/deployment.yaml

# Check deployment status
kubectl get deployment evaluation-service -n verifywise-services

# Watch deployment rollout
kubectl rollout status deployment/evaluation-service -n verifywise-services

# Restart deployment
kubectl rollout restart deployment/evaluation-service -n verifywise-services

# Rollback deployment
kubectl rollout undo deployment/evaluation-service -n verifywise-services
```

### Pods

```bash
# List pods
kubectl get pods -n verifywise-services -l app=evaluation-service

# Describe pod
kubectl describe pod <pod-name> -n verifywise-services

# Get pod logs
kubectl logs <pod-name> -n verifywise-services

# Follow logs
kubectl logs -f <pod-name> -n verifywise-services

# Get logs from all pods
kubectl logs -f deployment/evaluation-service -n verifywise-services

# Execute command in pod
kubectl exec -it <pod-name> -n verifywise-services -- /bin/bash

# Get pod events
kubectl get events -n verifywise-services --field-selector involvedObject.name=<pod-name>
```

### Service

```bash
# Get service details
kubectl get svc evaluation-service -n verifywise-services

# Describe service
kubectl describe svc evaluation-service -n verifywise-services

# Port forward to service
kubectl port-forward svc/evaluation-service 8000:8000 -n verifywise-services

# Test service endpoint
kubectl exec <pod-name> -n verifywise-services -- curl http://evaluation-service:8000/health
```

### Scaling

```bash
# Manual scaling
kubectl scale deployment evaluation-service --replicas=5 -n verifywise-services

# Check HPA status
kubectl get hpa evaluation-service-hpa -n verifywise-services

# Describe HPA
kubectl describe hpa evaluation-service-hpa -n verifywise-services

# Edit HPA
kubectl edit hpa evaluation-service-hpa -n verifywise-services
```

### Configuration

```bash
# View ConfigMap
kubectl get configmap evaluation-service-config -n verifywise-services -o yaml

# Edit ConfigMap
kubectl edit configmap evaluation-service-config -n verifywise-services

# View Secrets (base64 encoded)
kubectl get secret evaluation-service-secrets -n verifywise-services -o yaml

# Decode secret value
kubectl get secret evaluation-service-secrets -n verifywise-services -o jsonpath='{.data.DB_PASSWORD}' | base64 -d
```

### Debugging

```bash
# Get all resources
kubectl get all -n verifywise-services -l app=evaluation-service

# Check pod resource usage
kubectl top pod -n verifywise-services -l app=evaluation-service

# Check node resource usage
kubectl top nodes

# Get pod YAML
kubectl get pod <pod-name> -n verifywise-services -o yaml

# Get deployment YAML
kubectl get deployment evaluation-service -n verifywise-services -o yaml

# Check pod events
kubectl get events -n verifywise-services --sort-by='.lastTimestamp'
```

### Health Checks

```bash
# Test health endpoint
kubectl exec <pod-name> -n verifywise-services -- curl http://localhost:8000/health

# Test ready endpoint
kubectl exec <pod-name> -n verifywise-services -- curl http://localhost:8000/ready

# Test metrics endpoint
kubectl exec <pod-name> -n verifywise-services -- curl http://localhost:8000/metrics

# Test root endpoint
kubectl exec <pod-name> -n verifywise-services -- curl http://localhost:8000/
```

### Logs and Monitoring

```bash
# View recent logs
kubectl logs <pod-name> -n verifywise-services --tail=100

# View logs from previous container
kubectl logs <pod-name> -n verifywise-services --previous

# View logs with timestamps
kubectl logs <pod-name> -n verifywise-services --timestamps

# View logs since time
kubectl logs <pod-name> -n verifywise-services --since=1h

# Stream logs from all pods
kubectl logs -f deployment/evaluation-service -n verifywise-services --all-containers=true
```

### Troubleshooting

```bash
# Check if pod is ready
kubectl get pod <pod-name> -n verifywise-services -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}'

# Get pod restart count
kubectl get pod <pod-name> -n verifywise-services -o jsonpath='{.status.containerStatuses[0].restartCount}'

# Get pod IP
kubectl get pod <pod-name> -n verifywise-services -o jsonpath='{.status.podIP}'

# Check pod resource limits
kubectl get pod <pod-name> -n verifywise-services -o jsonpath='{.spec.containers[0].resources}'

# Get pod node
kubectl get pod <pod-name> -n verifywise-services -o jsonpath='{.spec.nodeName}'

# Describe node
kubectl describe node <node-name>
```

### Database Operations

```bash
# Connect to database from pod
kubectl exec -it <pod-name> -n verifywise-services -- \
  psql -h postgres-service -U postgres -d evaluation_db

# Run database migration
kubectl exec <pod-name> -n verifywise-services -- alembic upgrade head

# Check database connection
kubectl exec <pod-name> -n verifywise-services -- \
  curl -v telnet://postgres-service:5432
```

### Service Registry

```bash
# Check Consul registration
kubectl port-forward svc/consul-service 8500:8500 -n verifywise-services
# Visit http://localhost:8500/ui

# Query Consul API
kubectl exec <pod-name> -n verifywise-services -- \
  curl http://consul-service:8500/v1/catalog/service/evaluation-service
```

### Event Bus

```bash
# Check RabbitMQ connection
kubectl exec <pod-name> -n verifywise-services -- \
  curl -v telnet://rabbitmq-service:5672

# Access RabbitMQ management UI
kubectl port-forward svc/rabbitmq-service 15672:15672 -n verifywise-services
# Visit http://localhost:15672 (guest/guest)

# List queues
kubectl exec <pod-name> -n verifywise-services -- \
  curl -u guest:guest http://rabbitmq-service:15672/api/queues
```

### Cleanup

```bash
# Delete deployment
kubectl delete deployment evaluation-service -n verifywise-services

# Delete service
kubectl delete svc evaluation-service -n verifywise-services

# Delete HPA
kubectl delete hpa evaluation-service-hpa -n verifywise-services

# Delete all resources
kubectl delete -f k8s/deployment.yaml

# Delete namespace (removes everything)
kubectl delete namespace verifywise-services
```

## Environment Variables

### View all environment variables in pod

```bash
kubectl exec <pod-name> -n verifywise-services -- env | sort
```

### View specific environment variable

```bash
kubectl exec <pod-name> -n verifywise-services -- printenv SERVICE_NAME
```

## Resource Management

### Update resource limits

```bash
kubectl set resources deployment evaluation-service \
  --limits=cpu=2000m,memory=2Gi \
  --requests=cpu=500m,memory=512Mi \
  -n verifywise-services
```

### Update image

```bash
kubectl set image deployment/evaluation-service \
  evaluation-service=evaluation-service:v1.1.0 \
  -n verifywise-services
```

## Useful Aliases

Add these to your `.bashrc` or `.zshrc`:

```bash
# Namespace alias
alias kns='kubectl config set-context --current --namespace=verifywise-services'

# Evaluation service aliases
alias keval='kubectl get pods -n verifywise-services -l app=evaluation-service'
alias kevallogs='kubectl logs -f deployment/evaluation-service -n verifywise-services'
alias kevalexec='kubectl exec -it $(kubectl get pod -n verifywise-services -l app=evaluation-service -o jsonpath="{.items[0].metadata.name}") -n verifywise-services --'
alias kevalport='kubectl port-forward svc/evaluation-service 8000:8000 -n verifywise-services'
```

## Quick Tests

### Test service from within cluster

```bash
# Get a pod name
POD=$(kubectl get pod -n verifywise-services -l app=evaluation-service -o jsonpath='{.items[0].metadata.name}')

# Test health
kubectl exec $POD -n verifywise-services -- curl -s http://localhost:8000/health

# Test ready
kubectl exec $POD -n verifywise-services -- curl -s http://localhost:8000/ready

# Test root
kubectl exec $POD -n verifywise-services -- curl -s http://localhost:8000/
```

### Test service from local machine

```bash
# Port forward
kubectl port-forward svc/evaluation-service 8000:8000 -n verifywise-services &

# Test endpoints
curl http://localhost:8000/health
curl http://localhost:8000/ready
curl http://localhost:8000/metrics
curl http://localhost:8000/

# Stop port forward
kill %1
```

## Performance Monitoring

```bash
# Watch pod resource usage
watch kubectl top pod -n verifywise-services -l app=evaluation-service

# Watch HPA status
watch kubectl get hpa evaluation-service-hpa -n verifywise-services

# Watch pod count
watch kubectl get pods -n verifywise-services -l app=evaluation-service
```

## Emergency Procedures

### Service is down

```bash
# Check pod status
kubectl get pods -n verifywise-services -l app=evaluation-service

# Check recent events
kubectl get events -n verifywise-services --sort-by='.lastTimestamp' | tail -20

# Check logs
kubectl logs -f deployment/evaluation-service -n verifywise-services --tail=100

# Restart deployment
kubectl rollout restart deployment/evaluation-service -n verifywise-services
```

### High resource usage

```bash
# Check resource usage
kubectl top pod -n verifywise-services -l app=evaluation-service

# Scale up
kubectl scale deployment evaluation-service --replicas=10 -n verifywise-services

# Check HPA
kubectl get hpa evaluation-service-hpa -n verifywise-services
```

### Database connection issues

```bash
# Test database connectivity
kubectl exec <pod-name> -n verifywise-services -- \
  curl -v telnet://postgres-service:5432

# Check database service
kubectl get svc postgres-service -n verifywise-services

# Check database pods
kubectl get pods -n verifywise-services -l app=postgres
```

## Additional Resources

- [Kubernetes Cheat Sheet](https://kubernetes.io/docs/reference/kubectl/cheatsheet/)
- [kubectl Quick Reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/)
- [Debugging Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/)
