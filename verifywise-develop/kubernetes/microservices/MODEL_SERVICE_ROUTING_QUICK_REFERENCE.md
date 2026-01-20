# Model Service API Gateway Routing - Quick Reference

## Overview

This document provides a quick reference for the API Gateway routing configuration for the Model Service, implemented as part of Task 38 in the microservices architecture migration.

## Routing Configuration

### Route Pattern

The API Gateway routes all requests matching `/api/models/*` to the Model Service using a regex pattern:

```nginx
location ~ ^/api/models {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://model_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

### Supported Endpoints

The routing configuration supports all Model Service endpoints:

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

## Configuration Files Updated

The following API Gateway configuration files have been updated:

1. **Development**: `kubernetes/microservices/infrastructure/api-gateway-configmap.yaml`
2. **Staging**: `kubernetes/microservices/infrastructure/api-gateway-staging.yaml`
3. **Production**: `kubernetes/microservices/infrastructure/api-gateway-prod.yaml`
4. **JWT-enabled**: `kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml`

## Rate Limiting

- **Zone**: `api_limit`
- **Rate**: 100 requests per minute (development/production), 200 requests per minute (staging)
- **Burst**: 20 requests (development/production), 40 requests (staging)

## Headers Forwarded

All requests to the Model Service include the following headers:

- `Host`: Original host header
- `X-Real-IP`: Client's real IP address
- `X-Forwarded-For`: Proxy chain
- `X-Forwarded-Proto`: Original protocol (http/https)
- `X-Request-ID`: Unique request identifier for distributed tracing

## Testing the Routing

### Using curl

```bash
# Test model listing
curl -X GET http://api-gateway/api/models

# Test model creation
curl -X POST http://api-gateway/api/models \
  -H "Content-Type: application/json" \
  -d '{"name":"test-model","type":"classification"}'

# Test MLFlow integration
curl -X GET http://api-gateway/api/models/mlflow/status

# Test model metrics
curl -X GET http://api-gateway/api/models/{model-id}/metrics
```

### Using the test script

```bash
# Run the routing test script
cd kubernetes/microservices/scripts
./test-model-routing.sh
```

## Deployment

### Apply the updated configuration

```bash
# Development
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml

# Staging
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-staging.yaml

# Production
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-prod.yaml
```

### Restart the API Gateway

```bash
# Development
kubectl rollout restart deployment/api-gateway -n verifywise-dev

# Staging
kubectl rollout restart deployment/api-gateway -n verifywise-staging

# Production
kubectl rollout restart deployment/api-gateway -n verifywise-prod
```

## Validation

After deployment, validate the routing:

1. Check API Gateway logs for routing decisions
2. Verify requests reach the Model Service
3. Test all endpoint patterns
4. Verify rate limiting is working
5. Check distributed tracing headers are propagated

## Troubleshooting

### Requests not reaching Model Service

1. Check API Gateway logs:
   ```bash
   kubectl logs -n verifywise-dev deployment/api-gateway
   ```

2. Verify Model Service is running:
   ```bash
   kubectl get pods -n verifywise-dev -l app=model-service
   ```

3. Test Model Service directly:
   ```bash
   kubectl port-forward -n verifywise-dev svc/model-service 8080:80
   curl http://localhost:8080/api/models
   ```

### 404 Errors

- Verify the regex pattern matches your request path
- Check for typos in the location directive
- Ensure the Model Service is registered in the upstream block

### Rate Limiting Issues

- Check the rate limit zone configuration
- Adjust burst values if needed
- Monitor rate limit rejections in logs

## Requirements Validated

This routing configuration validates the following requirements:

- **Requirement 2.2**: API Gateway routes requests to appropriate microservices based on path
- **Requirement 2.4**: API Gateway supports path-based routing for `/api/models/*`

## Related Documentation

- [API Gateway Deployment Guide](API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Model Service README](../../services/model-service/README.md)
- [Model Service Deployment Guide](../../services/model-service/DEPLOYMENT_GUIDE.md)
