# API Gateway Configuration

This directory contains the API Gateway configuration and deployment manifests for the VerifyWise microservices architecture.

## Overview

The API Gateway serves as the single entry point for all client requests to the microservices. It is implemented using NGINX and provides:

- **Path-based routing** to microservices
- **Rate limiting** to prevent abuse
- **CORS configuration** for cross-origin requests
- **Health check endpoints** for monitoring
- **Request/response logging** with timing information
- **Load balancing** across service instances
- **Connection pooling** for improved performance

## Technology Choice

We chose **NGINX** over Kong for the following reasons:
- Simpler to configure and operate
- Lower resource footprint
- Excellent performance for our use case
- Team familiarity
- Built-in health checks and monitoring
- Native Kubernetes integration

## Files

- `api-gateway-configmap.yaml` - Development environment configuration
- `api-gateway-deployment.yaml` - Development deployment manifest
- `api-gateway-staging.yaml` - Staging environment (combined config + deployment)
- `api-gateway-prod.yaml` - Production environment (combined config + deployment)

## Routing Rules

The API Gateway routes requests based on URL path prefixes:

| Path Prefix | Target Service | Rate Limit |
|------------|----------------|------------|
| `/api/auth/*` | Auth Service | 20 req/min |
| `/api/users/*` | Auth Service | 20 req/min |
| `/api/projects/*` | Project Service | 100 req/min |
| `/api/assessments/*` | Project Service | 100 req/min |
| `/api/tasks/*` | Project Service | 100 req/min |
| `/api/risks/*` | Risk Service | 100 req/min |
| `/api/vendors/*` | Risk Service | 100 req/min |
| `/api/models/*` | Model Service | 100 req/min |
| `/api/policies/*` | Policy Service | 100 req/min |
| `/api/policy-templates/*` | Policy Service | 100 req/min |
| `/api/compliance-frameworks/*` | Policy Service | 100 req/min |
| `/api/evaluations/*` | Evaluation Service | 100 req/min |
| `/api/test-suites/*` | Evaluation Service | 100 req/min |
| `/api/benchmarks/*` | Evaluation Service | 100 req/min |
| `/api/notifications/*` | Notification Service | 100 req/min |
| `/api/integrations/*` | Notification Service | 100 req/min |
| `/api/webhooks/*` | Notification Service | 100 req/min |
| `/api/automation-rules/*` | Notification Service | 100 req/min |
| `/api/reports/*` | Reporting Service | 100 req/min |
| `/api/dashboard/*` | Reporting Service | 100 req/min |
| `/api/activity-logs/*` | Reporting Service | 100 req/min |
| `/api/metrics/*` | Reporting Service | 100 req/min |


## CORS Configuration

### Development
- Allows all origins (`*`)
- Allows all standard HTTP methods
- Allows common headers

### Production
- Restricts to specific origins (configured via `$http_origin`)
- Enables credentials
- Same methods and headers as development

## Rate Limiting

Rate limiting is implemented using NGINX's `limit_req_zone` directive:

- **API endpoints**: 100 requests per minute per IP
- **Auth endpoints**: 20 requests per minute per IP
- **Burst allowance**: 10-20 requests depending on endpoint

Rate limits can be adjusted by modifying the ConfigMap and redeploying.

## Health Checks

The API Gateway exposes a `/health` endpoint that returns:
- Status: `200 OK`
- Body: `healthy`

This endpoint is used by:
- Kubernetes liveness probes
- Kubernetes readiness probes
- External monitoring systems

## Deployment

### Prerequisites

1. Kubernetes cluster is running
2. Namespaces are created:
   ```bash
   kubectl apply -f namespaces.yaml
   ```

### Deploy to Development

```bash
cd ../scripts
./deploy-api-gateway.sh dev
```

### Deploy to Staging

```bash
cd ../scripts
./deploy-api-gateway.sh staging
```

### Deploy to Production

```bash
cd ../scripts
./deploy-api-gateway.sh prod
```

## Scaling

### Manual Scaling

```bash
kubectl scale deployment/api-gateway -n verifywise-dev --replicas=5
```

### Auto-scaling

Horizontal Pod Autoscaler (HPA) is configured to automatically scale based on:
- CPU utilization (target: 70%)
- Memory utilization (target: 80%)

**Development**: 2-10 replicas
**Staging**: 3-15 replicas
**Production**: 5-20 replicas

## Monitoring

### View Logs

```bash
# All pods
kubectl logs -n verifywise-dev -l app=api-gateway -f

# Specific pod
kubectl logs -n verifywise-dev <pod-name> -f
```

### View Metrics

```bash
# Pod status
kubectl get pods -n verifywise-dev -l app=api-gateway

# Service status
kubectl get service api-gateway -n verifywise-dev

# HPA status
kubectl get hpa api-gateway-hpa -n verifywise-dev
```


## Testing

### Test Health Endpoint

```bash
# Using port-forward
kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
curl http://localhost:8080/health

# Using LoadBalancer IP (if available)
GATEWAY_IP=$(kubectl get service api-gateway -n verifywise-dev -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
curl http://$GATEWAY_IP/health
```

### Test Routing

```bash
# Test auth endpoint (should return 404 or service-specific response)
curl http://localhost:8080/api/auth/health

# Test with authentication
curl -H "Authorization: Bearer <token>" http://localhost:8080/api/projects
```

### Test Rate Limiting

```bash
# Send multiple requests quickly to trigger rate limit
for i in {1..25}; do
  curl http://localhost:8080/api/auth/login
done
# Should see 429 Too Many Requests after exceeding limit
```

## Configuration Updates

To update the API Gateway configuration:

1. Edit the appropriate ConfigMap file
2. Apply the changes:
   ```bash
   kubectl apply -f api-gateway-configmap.yaml
   ```
3. Restart the deployment to pick up changes:
   ```bash
   kubectl rollout restart deployment/api-gateway -n verifywise-dev
   ```

## Troubleshooting

### Gateway Not Starting

Check pod logs:
```bash
kubectl logs -n verifywise-dev -l app=api-gateway
```

Common issues:
- Invalid NGINX configuration syntax
- ConfigMap not mounted correctly
- Resource limits too low

### 502 Bad Gateway Errors

This usually means the upstream service is not available:
1. Check if the target service is running:
   ```bash
   kubectl get pods -n verifywise-dev -l app=<service-name>
   ```
2. Check service DNS resolution:
   ```bash
   kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup <service-name>.verifywise-dev.svc.cluster.local
   ```

### High Latency

Check NGINX access logs for timing information:
```bash
kubectl logs -n verifywise-dev -l app=api-gateway | grep "rt="
```

The log format includes:
- `rt` - Total request time
- `uct` - Upstream connect time
- `uht` - Upstream header time
- `urt` - Upstream response time

## Security Considerations

1. **Rate Limiting**: Protects against DoS attacks
2. **CORS**: Prevents unauthorized cross-origin requests
3. **Security Headers**: Added in production (X-Frame-Options, X-Content-Type-Options, etc.)
4. **Request ID**: Unique ID for request tracing
5. **Connection Pooling**: Reduces connection overhead with keepalive

## Performance Optimization

1. **Worker Connections**: Configured based on environment (1024 dev, 2048 staging, 4096 prod)
2. **Keepalive**: Enabled for upstream connections in production
3. **Gzip Compression**: Enabled in production for text-based responses
4. **Connection Pooling**: HTTP/1.1 with keepalive for upstream services
5. **Resource Limits**: Tuned per environment

## Future Enhancements

- [ ] Add JWT validation at gateway level
- [ ] Implement request/response caching
- [ ] Add Prometheus metrics exporter
- [ ] Implement circuit breaker at gateway
- [ ] Add request body size limits per endpoint
- [ ] Implement IP whitelisting for admin endpoints
- [ ] Add WAF (Web Application Firewall) rules
- [ ] Implement API versioning support

## References

- [NGINX Documentation](https://nginx.org/en/docs/)
- [Kubernetes Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [Rate Limiting in NGINX](https://www.nginx.com/blog/rate-limiting-nginx/)
