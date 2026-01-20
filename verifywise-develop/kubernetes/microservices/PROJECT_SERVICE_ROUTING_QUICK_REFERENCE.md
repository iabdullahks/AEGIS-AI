# Project Service API Gateway Routing - Quick Reference

## Overview

This document provides a quick reference for the Project Service routing configuration in the API Gateway. The routing has been configured to direct requests for projects, assessments, and tasks to the Project Service microservice.

## Routing Configuration

### Configured Routes

The API Gateway routes the following paths to the Project Service:

- `/api/projects/*` - All project-related endpoints
- `/api/assessments/*` - All assessment-related endpoints  
- `/api/tasks/*` - All task-related endpoints

### Environment Configurations

#### Development Environment
- **File**: `api-gateway-with-jwt.yaml` (JWT-enabled)
- **File**: `api-gateway-configmap.yaml` (Basic configuration)
- **Namespace**: `verifywise-dev`
- **Upstream**: `project-service.verifywise-dev.svc.cluster.local:80`
- **Rate Limit**: 20 requests/burst
- **Authentication**: JWT validation required

#### Staging Environment
- **File**: `api-gateway-staging.yaml`
- **Namespace**: `verifywise-staging`
- **Upstream**: `project-service.verifywise-staging.svc.cluster.local:80`
- **Rate Limit**: 40 requests/burst
- **Authentication**: Basic (no JWT validation)

#### Production Environment
- **File**: `api-gateway-prod.yaml`
- **Namespace**: `verifywise-prod`
- **Upstream**: `project-service.verifywise-prod.svc.cluster.local:80`
- **Rate Limit**: 20 requests/burst
- **Authentication**: Basic (no JWT validation)

## Nginx Configuration Details

### Location Block (Development with JWT)
```nginx
location ~ ^/api/(projects|assessments|tasks) {
    limit_req zone=api_limit burst=20 nodelay;
    
    # JWT validation
    access_by_lua_block {
        local jwt_validator = require "api-gateway-jwt-validation"
        jwt_validator.validate()
    }
    
    proxy_pass http://project_service;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
    proxy_set_header X-User-ID $http_x_user_id;
    proxy_set_header X-User-Email $http_x_user_email;
    proxy_set_header X-User-Roles $http_x_user_roles;
}
```

### Location Block (Staging/Production)
```nginx
location ~ ^/api/(projects|assessments|tasks) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://project_service;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
    proxy_connect_timeout 5s;
    proxy_send_timeout 30s;
    proxy_read_timeout 30s;
}
```

## Supported Endpoints

### Project Endpoints
- `GET /api/projects` - List all projects
- `POST /api/projects` - Create a new project
- `GET /api/projects/{id}` - Get project by ID
- `PUT /api/projects/{id}` - Update project
- `DELETE /api/projects/{id}` - Delete project
- `GET /api/projects/{id}/assessments` - Get project assessments
- `GET /api/projects/{id}/tasks` - Get project tasks

### Assessment Endpoints
- `GET /api/assessments` - List all assessments
- `POST /api/assessments` - Create a new assessment
- `GET /api/assessments/{id}` - Get assessment by ID
- `PUT /api/assessments/{id}` - Update assessment
- `DELETE /api/assessments/{id}` - Delete assessment

### Task Endpoints
- `GET /api/tasks` - List all tasks
- `POST /api/tasks` - Create a new task
- `GET /api/tasks/{id}` - Get task by ID
- `PUT /api/tasks/{id}` - Update task
- `DELETE /api/tasks/{id}` - Delete task

## Testing

### Test Scripts
- **Linux/macOS**: `scripts/test-project-routing.sh`
- **Windows**: `scripts/test-project-routing.bat`

### Manual Testing

#### 1. Test Health Endpoint
```bash
# Port forward Project Service
kubectl port-forward -n verifywise-dev svc/project-service 8081:80

# Test health endpoint
curl http://localhost:8081/health
```

#### 2. Test Routing Through API Gateway
```bash
# Port forward API Gateway
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80

# Test routing (will return 401 without JWT token)
curl http://localhost:8080/api/projects
curl http://localhost:8080/api/assessments
curl http://localhost:8080/api/tasks
```

#### 3. Test with Authentication (Development)
```bash
# Get JWT token
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"password"}' | jq -r '.accessToken')

# Test authenticated request
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/projects
```

## Troubleshooting

### Common Issues

1. **503 Service Unavailable**
   - Check if Project Service is deployed and running
   - Verify service endpoints are accessible

2. **401 Unauthorized** (Development)
   - Expected behavior without JWT token
   - Obtain valid JWT token from Auth Service

3. **404 Not Found**
   - Check if API Gateway configuration is applied
   - Verify routing regex patterns match request paths

### Verification Commands

```bash
# Check API Gateway deployment
kubectl get deployment api-gateway -n verifywise-dev

# Check Project Service deployment
kubectl get deployment project-service -n verifywise-dev

# Check running pods
kubectl get pods -n verifywise-dev -l app=api-gateway
kubectl get pods -n verifywise-dev -l app=project-service

# Check service endpoints
kubectl get svc -n verifywise-dev api-gateway
kubectl get svc -n verifywise-dev project-service

# View API Gateway logs
kubectl logs -n verifywise-dev -l app=api-gateway

# View Project Service logs
kubectl logs -n verifywise-dev -l app=project-service
```

## Requirements Validation

This routing configuration satisfies the following requirements:

- **Requirement 2.2**: API Gateway routes requests to appropriate microservices based on request path
- **Requirement 2.4**: Path-based routing supports `/api/projects/*`, `/api/assessments/*`, and `/api/tasks/*`

## Files Modified

- ✅ `api-gateway-with-jwt.yaml` - Already configured
- ✅ `api-gateway-configmap.yaml` - Already configured  
- ✅ `api-gateway-staging.yaml` - Already configured
- ✅ `api-gateway-prod.yaml` - Already configured
- ✅ Test scripts created for validation

## Status

**COMPLETE** - All API Gateway configurations already include Project Service routing for:
- `/api/projects/*`
- `/api/assessments/*` 
- `/api/tasks/*`

The routing is properly configured across all environments (dev, staging, production) with appropriate rate limiting, authentication (where applicable), and proxy headers.