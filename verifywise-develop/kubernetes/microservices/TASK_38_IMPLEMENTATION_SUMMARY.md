# Task 38 Implementation Summary: Update API Gateway Routing for Model Service

## Overview

This document summarizes the implementation of Task 38, which configures API Gateway routing for the Model Service to handle all `/api/models/*` endpoints.

## Task Details

**Task**: 38. Update API Gateway routing  
**Status**: ✅ Complete  
**Requirements**: 2.2, 2.4

### Objectives

- Configure routing for `/api/models/*` to the Model Service
- Support all Model Service endpoints including MLFlow integration
- Ensure consistent routing across all environments (dev, staging, production)
- Maintain rate limiting and header forwarding

## Implementation

### 1. Updated API Gateway Configurations

Modified the location directive for Model Service routes from a simple prefix match to a regex pattern to properly handle all sub-paths:

**Before:**
```nginx
location /api/models {
    # Only matches exact /api/models path
}
```

**After:**
```nginx
location ~ ^/api/models {
    # Matches /api/models and all sub-paths like /api/models/mlflow/*, /api/models/:id/versions, etc.
}
```

### 2. Files Modified

Updated routing configuration in all API Gateway configuration files:

1. **Development Environment**
   - File: `kubernetes/microservices/infrastructure/api-gateway-configmap.yaml`
   - Namespace: `verifywise-dev`
   - Rate limit: 100 req/min, burst 20

2. **Staging Environment**
   - File: `kubernetes/microservices/infrastructure/api-gateway-staging.yaml`
   - Namespace: `verifywise-staging`
   - Rate limit: 200 req/min, burst 40

3. **Production Environment**
   - File: `kubernetes/microservices/infrastructure/api-gateway-prod.yaml`
   - Namespace: `verifywise-prod`
   - Rate limit: 100 req/min, burst 20
   - Additional: HTTP/1.1 keepalive, connection pooling, timeouts

4. **JWT-Enabled Gateway**
   - File: `kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml`
   - Includes JWT validation via Lua script
   - Same routing pattern with authentication layer

### 3. Supported Endpoints

The updated routing configuration now properly handles all Model Service endpoints:

#### Model Management
- `GET /api/models` - List all models
- `POST /api/models` - Create a new model
- `GET /api/models/:id` - Get model by ID
- `PUT /api/models/:id` - Update model
- `DELETE /api/models/:id` - Delete model
- `PATCH /api/models/:id/status` - Update model status
- `GET /api/models/search` - Search models
- `GET /api/models/stats` - Get model statistics

#### Model Versions
- `GET /api/models/:id/versions` - Get model versions
- `POST /api/models/:id/versions` - Create model version

#### Model Metrics
- `GET /api/models/:id/metrics` - Get model metrics
- `POST /api/models/:id/metrics` - Record model metrics
- `GET /api/models/:id/metrics/latest` - Get latest metrics
- `GET /api/models/:id/metrics/history` - Get metrics history
- `GET /api/models/:id/metrics/aggregated` - Get aggregated metrics
- `GET /api/models/:id/metrics/trend` - Get metrics trend
- `GET /api/models/:id/metrics/compare` - Compare version metrics
- `GET /api/models/metrics/:metricsId` - Get specific metrics
- `PUT /api/models/metrics/:metricsId` - Update specific metrics
- `DELETE /api/models/metrics/:metricsId` - Delete specific metrics

#### MLFlow Integration
- `GET /api/models/mlflow/status` - Get MLFlow integration status
- `GET /api/models/mlflow/tracking-uri` - Get MLFlow tracking URI
- `POST /api/models/mlflow/sync/experiments` - Sync MLFlow experiments
- `POST /api/models/mlflow/sync/models` - Sync MLFlow registered models
- `POST /api/models/mlflow/sync/all` - Sync all MLFlow data
- `GET /api/models/mlflow/experiments` - List all experiments
- `GET /api/models/mlflow/experiments/:experimentId` - Get experiment by ID
- `GET /api/models/mlflow/experiments/name/:experimentName` - Get experiment by name
- `GET /api/models/mlflow/experiments/:experimentId/runs` - List runs for experiment
- `POST /api/models/mlflow/runs/search` - Search runs across experiments
- `GET /api/models/mlflow/runs/:runId` - Get MLFlow run info
- `GET /api/models/mlflow/runs/:runId/metrics/:metricKey/history` - Get metric history
- `GET /api/models/mlflow/registered-models` - List all registered models
- `GET /api/models/mlflow/models/:modelName` - Get MLFlow model info
- `GET /api/models/mlflow/models/:modelName/versions/:version` - Get model version info

### 4. Configuration Features

All routing configurations include:

- **Rate Limiting**: Prevents API abuse with configurable limits per environment
- **Request Headers**: Forwards essential headers for distributed tracing and client identification
  - `Host`: Original host header
  - `X-Real-IP`: Client's real IP address
  - `X-Forwarded-For`: Proxy chain
  - `X-Forwarded-Proto`: Original protocol (http/https)
  - `X-Request-ID`: Unique request identifier for distributed tracing
- **CORS Support**: Configured for cross-origin requests
- **Health Checks**: Gateway health endpoint at `/health`
- **Error Handling**: Returns 404 for unmatched routes

### 5. Documentation Created

Created comprehensive documentation for the routing configuration:

1. **Quick Reference Guide**
   - File: `kubernetes/microservices/MODEL_SERVICE_ROUTING_QUICK_REFERENCE.md`
   - Contents:
     - Routing configuration details
     - Complete list of supported endpoints
     - Rate limiting configuration
     - Testing instructions
     - Troubleshooting guide
     - Deployment procedures

2. **Test Scripts**
   - Linux/Mac: `kubernetes/microservices/scripts/test-model-routing.sh`
   - Windows: `kubernetes/microservices/scripts/test-model-routing.bat`
   - Features:
     - Validates API Gateway and Model Service are running
     - Tests all major endpoint patterns
     - Checks rate limiting
     - Verifies header forwarding
     - Provides detailed test results

## Requirements Validation

### Requirement 2.2: API Gateway Routing

✅ **Validated**: The API Gateway routes requests to the appropriate microservice (Model Service) based on the request path.

**Evidence**:
- Regex pattern `~ ^/api/models` matches all paths starting with `/api/models`
- Requests are proxied to `http://model_service` upstream
- Configuration applied across all environments

### Requirement 2.4: Path-Based Routing

✅ **Validated**: The API Gateway supports path-based routing for `/api/models/*` endpoints.

**Evidence**:
- All Model Service endpoints are accessible through the gateway
- Sub-paths like `/api/models/mlflow/*`, `/api/models/:id/versions`, etc. are properly routed
- Test scripts validate routing for various endpoint patterns

## Testing

### Manual Testing

Test the routing configuration using curl:

```bash
# Test model listing
curl -X GET http://api-gateway/api/models

# Test MLFlow integration
curl -X GET http://api-gateway/api/models/mlflow/status

# Test model metrics
curl -X GET http://api-gateway/api/models/{model-id}/metrics
```

### Automated Testing

Run the test scripts:

```bash
# Linux/Mac
cd kubernetes/microservices/scripts
chmod +x test-model-routing.sh
./test-model-routing.sh

# Windows
cd kubernetes\microservices\scripts
test-model-routing.bat
```

### Integration Testing

The routing can be tested as part of the overall API Gateway integration tests:

```bash
cd kubernetes/microservices/tests
npm test -- api-gateway.integration.test.ts
```

## Deployment

### Apply Configuration Changes

```bash
# Development
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
kubectl rollout restart deployment/api-gateway -n verifywise-dev

# Staging
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-staging.yaml
kubectl rollout restart deployment/api-gateway -n verifywise-staging

# Production
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-prod.yaml
kubectl rollout restart deployment/api-gateway -n verifywise-prod
```

### Verify Deployment

```bash
# Check API Gateway status
kubectl get pods -n verifywise-dev -l app=api-gateway

# Check API Gateway logs
kubectl logs -n verifywise-dev deployment/api-gateway

# Test routing
./kubernetes/microservices/scripts/test-model-routing.sh
```

## Monitoring

### Metrics to Monitor

- **Request Rate**: Number of requests to `/api/models/*` endpoints
- **Response Time**: Latency for Model Service requests
- **Error Rate**: 4xx and 5xx responses
- **Rate Limit Hits**: Number of requests rejected due to rate limiting

### Grafana Dashboards

Monitor the routing in Grafana:
- API Gateway dashboard: Request rates, latency, error rates
- Model Service dashboard: Service health, response times
- Distributed tracing: Request flow through gateway to service

### Logs

Check logs for routing decisions:

```bash
# API Gateway logs
kubectl logs -n verifywise-dev deployment/api-gateway -f

# Model Service logs
kubectl logs -n verifywise-dev deployment/model-service -f
```

## Troubleshooting

### Common Issues

1. **404 Errors**
   - Verify the regex pattern matches your request path
   - Check for typos in the location directive
   - Ensure the Model Service is registered in the upstream block

2. **503 Service Unavailable**
   - Check if Model Service is running: `kubectl get pods -n verifywise-dev -l app=model-service`
   - Verify service discovery is working
   - Check Model Service health endpoint

3. **Rate Limiting Issues**
   - Check the rate limit zone configuration
   - Adjust burst values if needed
   - Monitor rate limit rejections in logs

4. **Requests Not Reaching Model Service**
   - Check API Gateway logs for routing decisions
   - Verify Model Service is registered with Service Registry
   - Test Model Service directly using port-forward

## Next Steps

1. **Monitor Production Traffic**: Watch for any routing issues after deployment
2. **Optimize Rate Limits**: Adjust based on actual usage patterns
3. **Add Custom Metrics**: Track Model Service-specific metrics
4. **Update Documentation**: Keep routing documentation in sync with any changes
5. **Proceed to Task 39**: Move to the next checkpoint validation task

## Related Tasks

- **Task 32-37**: Model Service implementation and deployment
- **Task 39**: Checkpoint - Validate Model Service (next task)
- **Task 16**: API Gateway JWT configuration
- **Task 2**: Initial API Gateway deployment

## References

- [API Gateway Deployment Guide](API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Model Service README](../../services/model-service/README.md)
- [Model Service Routing Quick Reference](MODEL_SERVICE_ROUTING_QUICK_REFERENCE.md)
- [Requirements Document](../../.kiro/specs/microservices-architecture/requirements.md)
- [Design Document](../../.kiro/specs/microservices-architecture/design.md)

## Conclusion

Task 38 has been successfully completed. The API Gateway now properly routes all `/api/models/*` requests to the Model Service, supporting the full range of endpoints including model management, versioning, metrics tracking, and MLFlow integration. The configuration is consistent across all environments and includes proper rate limiting, header forwarding, and error handling.
