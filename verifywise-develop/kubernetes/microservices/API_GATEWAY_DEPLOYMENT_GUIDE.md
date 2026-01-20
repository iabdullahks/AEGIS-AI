# API Gateway Deployment Guide

This guide provides step-by-step instructions for deploying the API Gateway for the VerifyWise microservices architecture.

## Prerequisites

Before deploying the API Gateway, ensure you have:

1. **Kubernetes Cluster**: Running cluster (Minikube, Kind, or cloud provider)
2. **kubectl**: Installed and configured to access your cluster
3. **Namespaces**: Created for your target environment

## Quick Start

### 1. Create Namespaces (if not already created)

```bash
kubectl apply -f kubernetes/microservices/infrastructure/namespaces.yaml
```

### 2. Deploy API Gateway to Development

```bash
cd kubernetes/microservices/scripts
./deploy-api-gateway.sh dev
```

### 3. Verify Deployment

```bash
./test-api-gateway.sh dev
```

### 4. Test Health Endpoint

```bash
# Using port-forward
kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
curl http://localhost:8080/health
# Expected output: healthy
```

## Detailed Deployment Steps

### Step 1: Review Configuration

Before deploying, review the API Gateway configuration:

```bash
# View the ConfigMap
cat kubernetes/microservices/infrastructure/api-gateway-configmap.yaml

# View the Deployment manifest
cat kubernetes/microservices/infrastructure/api-gateway-deployment.yaml
```

Key configuration points:
- **Rate limits**: 100 req/min for API endpoints, 20 req/min for auth
- **CORS**: Allows all origins in development
- **Replicas**: 2 in development, 3 in staging, 5 in production
- **Resources**: CPU and memory limits per environment

### Step 2: Deploy ConfigMap

The ConfigMap contains the NGINX configuration:

```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
```

Verify:
```bash
kubectl get configmap api-gateway-config -n verifywise-dev
kubectl describe configmap api-gateway-config -n verifywise-dev
```


### Step 3: Deploy API Gateway

Deploy the API Gateway deployment, service, and HPA:

```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-deployment.yaml
```

Verify:
```bash
# Check deployment
kubectl get deployment api-gateway -n verifywise-dev

# Check pods
kubectl get pods -n verifywise-dev -l app=api-gateway

# Check service
kubectl get service api-gateway -n verifywise-dev

# Check HPA
kubectl get hpa api-gateway-hpa -n verifywise-dev
```

### Step 4: Wait for Rollout

Wait for the deployment to complete:

```bash
kubectl rollout status deployment/api-gateway -n verifywise-dev --timeout=300s
```

### Step 5: Verify Health

Test the health endpoint:

```bash
# Get a pod name
POD_NAME=$(kubectl get pods -n verifywise-dev -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')

# Test health endpoint from inside the pod
kubectl exec -n verifywise-dev $POD_NAME -- wget -q -O - http://localhost:80/health

# Expected output: healthy
```

### Step 6: Access the Gateway

#### Option A: Using Port Forward (Development)

```bash
kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
```

Then access:
- Health: `http://localhost:8080/health`
- API endpoints: `http://localhost:8080/api/*`

#### Option B: Using LoadBalancer IP (Cloud)

```bash
# Get the external IP
GATEWAY_IP=$(kubectl get service api-gateway -n verifywise-dev -o jsonpath='{.status.loadBalancer.ingress[0].ip}')

# Test
curl http://$GATEWAY_IP/health
```

## Environment-Specific Deployments

### Staging Environment

```bash
# Deploy to staging
./deploy-api-gateway.sh staging

# Verify
./test-api-gateway.sh staging

# Access
kubectl port-forward -n verifywise-staging service/api-gateway 8080:80
```

### Production Environment

```bash
# Deploy to production
./deploy-api-gateway.sh prod

# Verify
./test-api-gateway.sh prod

# Get external IP
kubectl get service api-gateway -n verifywise-prod
```

## Configuration Customization

### Adjusting Rate Limits

Edit the ConfigMap to change rate limits:

```yaml
# In api-gateway-configmap.yaml
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=200r/m;  # Increase to 200 req/min
```

Apply changes:
```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

### Adjusting Replicas

Manually scale:
```bash
kubectl scale deployment/api-gateway -n verifywise-dev --replicas=5
```

Or edit the HPA:
```bash
kubectl edit hpa api-gateway-hpa -n verifywise-dev
```

### Adding New Routes

To add a new service route:

1. Edit the ConfigMap:
```nginx
# Add upstream
upstream new_service {
    server new-service.verifywise-dev.svc.cluster.local:80;
}

# Add location block
location /api/new-service {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://new_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

2. Apply and restart:
```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```


## Monitoring and Troubleshooting

### View Logs

```bash
# All pods
kubectl logs -n verifywise-dev -l app=api-gateway -f

# Specific pod
kubectl logs -n verifywise-dev <pod-name> -f

# Previous pod (if crashed)
kubectl logs -n verifywise-dev <pod-name> --previous
```

### Check NGINX Configuration

```bash
POD_NAME=$(kubectl get pods -n verifywise-dev -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')

# Test configuration syntax
kubectl exec -n verifywise-dev $POD_NAME -- nginx -t

# View loaded configuration
kubectl exec -n verifywise-dev $POD_NAME -- cat /etc/nginx/nginx.conf
```

### Common Issues

#### 1. Pods Not Starting

**Symptom**: Pods stuck in `Pending` or `CrashLoopBackOff`

**Diagnosis**:
```bash
kubectl describe pod <pod-name> -n verifywise-dev
kubectl logs <pod-name> -n verifywise-dev
```

**Common causes**:
- Invalid NGINX configuration syntax
- ConfigMap not mounted
- Insufficient resources

**Solution**:
```bash
# Check ConfigMap
kubectl get configmap api-gateway-config -n verifywise-dev

# Validate NGINX config locally (if you have nginx installed)
kubectl get configmap api-gateway-config -n verifywise-dev -o jsonpath='{.data.nginx\.conf}' > /tmp/nginx.conf
nginx -t -c /tmp/nginx.conf

# Check resource availability
kubectl describe nodes
```

#### 2. 502 Bad Gateway

**Symptom**: API Gateway returns 502 errors

**Diagnosis**:
```bash
# Check if upstream services exist
kubectl get service -n verifywise-dev

# Check DNS resolution
kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup auth-service.verifywise-dev.svc.cluster.local
```

**Solution**:
- Ensure target services are deployed and running
- Verify service names in ConfigMap match actual service names
- Check network policies aren't blocking traffic

#### 3. Rate Limiting Too Aggressive

**Symptom**: Getting 429 Too Many Requests errors

**Solution**:
Adjust rate limits in ConfigMap:
```yaml
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=200r/m;
```

#### 4. CORS Issues

**Symptom**: Browser shows CORS errors

**Solution**:
Check CORS headers in ConfigMap:
```nginx
add_header 'Access-Control-Allow-Origin' '*' always;
add_header 'Access-Control-Allow-Methods' 'GET, POST, PUT, DELETE, OPTIONS' always;
add_header 'Access-Control-Allow-Headers' 'Authorization, Content-Type, X-Requested-With' always;
```

### Performance Monitoring

#### Check Resource Usage

```bash
# CPU and memory usage
kubectl top pods -n verifywise-dev -l app=api-gateway

# HPA status
kubectl get hpa api-gateway-hpa -n verifywise-dev

# Detailed HPA metrics
kubectl describe hpa api-gateway-hpa -n verifywise-dev
```

#### Analyze Request Latency

```bash
# View access logs with timing
kubectl logs -n verifywise-dev -l app=api-gateway | grep "rt="

# Example log entry:
# 10.0.0.1 - - [14/Jan/2026:10:30:45 +0000] "GET /api/projects HTTP/1.1" 200 1234 "-" "curl/7.68.0" "-" rt=0.123 uct="0.001" uht="0.002" urt="0.120"
```

Timing fields:
- `rt`: Total request time
- `uct`: Upstream connect time
- `uht`: Upstream header time
- `urt`: Upstream response time

## Testing

### Test Health Endpoint

```bash
curl http://localhost:8080/health
# Expected: healthy
```

### Test Routing

```bash
# Test auth endpoint (will fail if service not deployed)
curl http://localhost:8080/api/auth/health

# Test with authentication
curl -H "Authorization: Bearer <token>" http://localhost:8080/api/projects
```

### Test Rate Limiting

```bash
# Send 25 requests quickly
for i in {1..25}; do
  curl -w "\n" http://localhost:8080/api/auth/login
done

# Should see 429 errors after exceeding limit
```

### Test CORS

```bash
# Preflight request
curl -X OPTIONS http://localhost:8080/api/projects \
  -H "Origin: http://example.com" \
  -H "Access-Control-Request-Method: GET" \
  -v

# Should see CORS headers in response
```

## Rollback

If you need to rollback to a previous version:

```bash
# View rollout history
kubectl rollout history deployment/api-gateway -n verifywise-dev

# Rollback to previous version
kubectl rollout undo deployment/api-gateway -n verifywise-dev

# Rollback to specific revision
kubectl rollout undo deployment/api-gateway -n verifywise-dev --to-revision=2
```

## Cleanup

To remove the API Gateway:

```bash
# Delete deployment and service
kubectl delete -f kubernetes/microservices/infrastructure/api-gateway-deployment.yaml

# Delete ConfigMap
kubectl delete -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml

# Or delete by label
kubectl delete all -n verifywise-dev -l app=api-gateway
```

## Next Steps

After deploying the API Gateway:

1. **Deploy Event Bus** (RabbitMQ/Kafka) - See Phase 1, Task 3
2. **Deploy Service Registry** (Consul) - See Phase 1, Task 4
3. **Deploy Configuration Service** - See Phase 1, Task 5
4. **Set up Monitoring** - See Phase 1, Task 6
5. **Deploy Microservices** - See Phase 2+

## References

- [API Gateway README](infrastructure/API_GATEWAY_README.md)
- [NGINX Documentation](https://nginx.org/en/docs/)
- [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Horizontal Pod Autoscaler](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
