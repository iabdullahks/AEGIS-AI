#!/bin/bash

# Architecture Documentation Update Script
# Updates documentation to reflect the completed microservices migration

set -e

# Configuration
DOCS_DIR="./docs"
ARCHITECTURE_DOC="$DOCS_DIR/architecture.md"
DEPLOYMENT_DOC="$DOCS_DIR/deployment.md"
API_DOC="$DOCS_DIR/api-reference.md"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

# Create docs directory if it doesn't exist
mkdir -p "$DOCS_DIR"

# Update architecture documentation
update_architecture_docs() {
    log "Updating architecture documentation..."
    
    cat > "$ARCHITECTURE_DOC" << 'EOF'
# VerifyWise Architecture

## Overview

VerifyWise has been successfully migrated from a monolithic architecture to a microservices-based architecture. This document describes the current system architecture.

## Architecture Diagram

```mermaid
graph TB
    Client[Frontend Client]
    Gateway[API Gateway<br/>Kong/NGINX]
    
    subgraph "Microservices"
        Auth[Auth Service<br/>Node.js]
        Project[Project Service<br/>Node.js]
        Risk[Risk Service<br/>Node.js]
        Model[Model Service<br/>Node.js]
        Policy[Policy Service<br/>Node.js]
        Eval[Evaluation Service<br/>Python]
        Notif[Notification Service<br/>Node.js]
        Report[Reporting Service<br/>Node.js]
    end
    
    subgraph "Infrastructure"
        EventBus[Event Bus<br/>RabbitMQ]
        Registry[Service Registry<br/>Consul]
        Config[Config Service<br/>Consul KV]
        Cache[Redis Cache]
    end
    
    subgraph "Data Layer"
        AuthDB[(Auth DB)]
        ProjectDB[(Project DB)]
        RiskDB[(Risk DB)]
        ModelDB[(Model DB)]
        PolicyDB[(Policy DB)]
        EvalDB[(Eval DB)]
        NotifDB[(Notif DB)]
        ReportDB[(Report DB)]
    end
    
    Client --> Gateway
    Gateway --> Auth
    Gateway --> Project
    Gateway --> Risk
    Gateway --> Model
    Gateway --> Policy
    Gateway --> Eval
    Gateway --> Notif
    Gateway --> Report
    
    Auth --> AuthDB
    Project --> ProjectDB
    Risk --> RiskDB
    Model --> ModelDB
    Policy --> PolicyDB
    Eval --> EvalDB
    Notif --> NotifDB
    Report --> ReportDB
    
    Auth -.-> EventBus
    Project -.-> EventBus
    Risk -.-> EventBus
    Model -.-> EventBus
    Policy -.-> EventBus
    Notif -.-> EventBus
    
    Auth --> Registry
    Project --> Registry
    Risk --> Registry
    Model --> Registry
    Policy --> Registry
    Eval --> Registry
    Notif --> Registry
    Report --> Registry
```

## Microservices

### Auth Service
- **Purpose**: User authentication, authorization, and RBAC
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - JWT token generation and validation
  - OAuth2 integration (Google, Microsoft)
  - Role-based access control
  - User management

### Project Service
- **Purpose**: AI project management and assessments
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - Project lifecycle management
  - Compliance assessments (EU AI Act, ISO 42001, NIST AI RMF)
  - Task management
  - CE marking registry

### Risk Service
- **Purpose**: Risk management and vendor risk tracking
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - Risk identification and assessment
  - Vendor risk management
  - Risk mitigation tracking
  - Integration with external risk repositories

### Model Service
- **Purpose**: AI model inventory and lifecycle management
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - Model registration and versioning
  - Model metadata tracking
  - Performance metrics
  - MLFlow integration

### Policy Service
- **Purpose**: Policy management and compliance frameworks
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - Policy versioning and approval workflows
  - Policy template library
  - Compliance framework mapping
  - Policy distribution and acknowledgment

### Evaluation Service
- **Purpose**: LLM evaluation and testing
- **Technology**: Python + FastAPI
- **Database**: PostgreSQL
- **Key Features**:
  - Model evaluation and benchmarking
  - Bias and fairness testing
  - Integration with evaluation frameworks
  - Automated testing pipelines

### Notification Service
- **Purpose**: Notifications and integrations
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - Email notifications (multiple providers)
  - Slack integration
  - Webhook management
  - Automation rules engine

### Reporting Service
- **Purpose**: Analytics, reports, and dashboards
- **Technology**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **Key Features**:
  - Dashboard data aggregation
  - Report generation (PDF, DOCX)
  - Activity logging and audit trails
  - Metrics calculation and analytics

## Infrastructure Components

### API Gateway
- **Technology**: NGINX with Lua scripting
- **Purpose**: Single entry point for all client requests
- **Features**:
  - JWT authentication and authorization
  - Request routing to microservices
  - Rate limiting and CORS handling
  - Request/response logging

### Event Bus
- **Technology**: RabbitMQ
- **Purpose**: Asynchronous communication between services
- **Features**:
  - Reliable message delivery
  - Topic-based routing
  - Dead letter queues
  - Message persistence

### Service Registry
- **Technology**: Consul
- **Purpose**: Service discovery and health monitoring
- **Features**:
  - Automatic service registration
  - Health check monitoring
  - Load balancing support
  - Service metadata storage

### Configuration Service
- **Technology**: Consul KV
- **Purpose**: Centralized configuration management
- **Features**:
  - Environment-specific configurations
  - Dynamic configuration updates
  - Secrets encryption
  - Configuration versioning

### Monitoring Stack
- **Prometheus**: Metrics collection and alerting
- **Grafana**: Visualization and dashboards
- **Jaeger**: Distributed tracing
- **ELK Stack**: Centralized logging

## Communication Patterns

### Synchronous Communication
- RESTful HTTP APIs between services
- JWT token propagation for authentication
- Circuit breaker patterns for resilience
- Timeout and retry policies

### Asynchronous Communication
- Event-driven architecture using RabbitMQ
- Domain events for state changes
- Event sourcing for audit trails
- Eventual consistency patterns

## Data Management

### Database per Service
- Each microservice owns its data schema
- No direct database access between services
- Data consistency through events and sagas
- Independent database scaling

### Data Migration
- Complete migration from monolithic database
- Service-specific data ownership
- Data integrity validation
- Rollback capabilities maintained

## Security

### Authentication and Authorization
- Centralized authentication through Auth Service
- JWT tokens for service-to-service communication
- Role-based access control (RBAC)
- OAuth2 integration for external providers

### Network Security
- Service-to-service TLS encryption
- Network policies for traffic isolation
- API rate limiting and throttling
- Input validation at service boundaries

### Secrets Management
- Kubernetes secrets for sensitive data
- Encrypted configuration values
- Regular secret rotation
- Audit logging for secret access

## Deployment

### Container Orchestration
- Kubernetes for container management
- Docker containers for all services
- Horizontal pod autoscaling
- Rolling updates with zero downtime

### Environments
- Development: Local Kubernetes (Kind/Minikube)
- Staging: Cloud Kubernetes cluster
- Production: High-availability Kubernetes cluster

### CI/CD Pipeline
- GitHub Actions for automated builds
- Docker image building and pushing
- Automated testing and validation
- Progressive deployment strategies

## Monitoring and Observability

### Metrics
- Service-level metrics (latency, throughput, errors)
- Infrastructure metrics (CPU, memory, disk)
- Business metrics (user activity, feature usage)
- Custom application metrics

### Logging
- Structured logging with correlation IDs
- Centralized log aggregation
- Log retention and archival policies
- Real-time log analysis

### Tracing
- Distributed tracing across all services
- Request flow visualization
- Performance bottleneck identification
- Error propagation tracking

### Alerting
- Proactive alerting for system issues
- SLA-based alerting thresholds
- Escalation policies and on-call rotation
- Integration with notification channels

## Migration Benefits

### Technical Benefits
- **Independent Deployability**: Services can be deployed independently
- **Horizontal Scaling**: Scale services based on individual load patterns
- **Technology Flexibility**: Use appropriate technology for each service
- **Fault Isolation**: Failures in one service don't cascade to others
- **Better Resource Utilization**: Optimize resources per service

### Organizational Benefits
- **Team Autonomy**: Teams can own and develop services independently
- **Faster Development**: Parallel development across multiple teams
- **Reduced Coordination**: Less coordination needed for deployments
- **Specialized Expertise**: Teams can specialize in specific domains

## Future Considerations

### Potential Improvements
- Service mesh implementation (Istio/Linkerd)
- Advanced deployment strategies (canary, blue-green)
- Multi-region deployment for high availability
- Event sourcing and CQRS patterns
- GraphQL federation for unified API

### Monitoring and Optimization
- Continuous performance monitoring
- Cost optimization based on usage patterns
- Capacity planning and auto-scaling tuning
- Security audits and compliance validation

---

**Last Updated**: $(date)
**Architecture Status**: Microservices Migration Complete ✅
EOF

    success "Architecture documentation updated"
}

# Update deployment documentation
update_deployment_docs() {
    log "Updating deployment documentation..."
    
    cat > "$DEPLOYMENT_DOC" << 'EOF'
# VerifyWise Deployment Guide

## Overview

This guide covers the deployment of VerifyWise microservices architecture to Kubernetes environments.

## Prerequisites

- Kubernetes cluster (1.20+)
- kubectl configured for cluster access
- Docker registry access
- Helm 3.x (optional, for infrastructure components)

## Infrastructure Setup

### 1. Create Namespaces

```bash
kubectl create namespace verifywise-dev
kubectl create namespace verifywise-staging
kubectl create namespace verifywise-prod
```

### 2. Deploy Infrastructure Components

#### Event Bus (RabbitMQ)
```bash
kubectl apply -f kubernetes/microservices/infrastructure/event-bus-rabbitmq.yaml -n verifywise-dev
```

#### Service Registry (Consul)
```bash
kubectl apply -f kubernetes/microservices/infrastructure/service-registry-consul.yaml -n verifywise-dev
```

#### Configuration Service
```bash
kubectl apply -f kubernetes/microservices/infrastructure/config-service-consul-kv.yaml -n verifywise-dev
```

#### Monitoring Stack
```bash
kubectl apply -f kubernetes/microservices/infrastructure/prometheus-setup.yaml -n verifywise-dev
kubectl apply -f kubernetes/microservices/infrastructure/grafana-setup.yaml -n verifywise-dev
kubectl apply -f kubernetes/microservices/infrastructure/jaeger-setup.yaml -n verifywise-dev
```

### 3. Deploy API Gateway

```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml -n verifywise-dev
```

## Microservices Deployment

### 1. Auth Service

```bash
# Build and push image
cd services/auth-service
docker build -t your-registry/auth-service:latest .
docker push your-registry/auth-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 2. Project Service

```bash
# Build and push image
cd services/project-service
docker build -t your-registry/project-service:latest .
docker push your-registry/project-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 3. Risk Service

```bash
# Build and push image
cd services/risk-service
docker build -t your-registry/risk-service:latest .
docker push your-registry/risk-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 4. Model Service

```bash
# Build and push image
cd services/model-service
docker build -t your-registry/model-service:latest .
docker push your-registry/model-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 5. Policy Service

```bash
# Build and push image
cd services/policy-service
docker build -t your-registry/policy-service:latest .
docker push your-registry/policy-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 6. Evaluation Service

```bash
# Build and push image
cd EvalServer
docker build -t your-registry/evaluation-service:latest .
docker push your-registry/evaluation-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 7. Notification Service

```bash
# Build and push image
cd services/notification-service
docker build -t your-registry/notification-service:latest .
docker push your-registry/notification-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

### 8. Reporting Service

```bash
# Build and push image
cd services/reporting-service
docker build -t your-registry/reporting-service:latest .
docker push your-registry/reporting-service:latest

# Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml -n verifywise-dev
```

## Configuration

### Environment Variables

Each service requires specific environment variables. Create ConfigMaps and Secrets:

```bash
# Database configuration
kubectl create secret generic db-credentials \
  --from-literal=username=your-db-user \
  --from-literal=password=your-db-password \
  -n verifywise-dev

# JWT secret
kubectl create secret generic jwt-secret \
  --from-literal=secret=your-jwt-secret \
  -n verifywise-dev

# Service configuration
kubectl create configmap service-config \
  --from-literal=database-host=your-db-host \
  --from-literal=database-port=5432 \
  --from-literal=redis-host=redis-service \
  --from-literal=rabbitmq-host=rabbitmq-service \
  -n verifywise-dev
```

### Database Setup

Each service requires its own database schema:

```bash
# Run database migrations for each service
kubectl exec -it deployment/auth-service -n verifywise-dev -- npm run migrate
kubectl exec -it deployment/project-service -n verifywise-dev -- npm run migrate
kubectl exec -it deployment/risk-service -n verifywise-dev -- npm run migrate
kubectl exec -it deployment/model-service -n verifywise-dev -- npm run migrate
kubectl exec -it deployment/policy-service -n verifywise-dev -- npm run migrate
kubectl exec -it deployment/notification-service -n verifywise-dev -- npm run migrate
kubectl exec -it deployment/reporting-service -n verifywise-dev -- npm run migrate
```

## Verification

### Health Checks

```bash
# Check all deployments
kubectl get deployments -n verifywise-dev

# Check service health
curl http://your-api-gateway/health
curl http://your-api-gateway/api/auth/health
curl http://your-api-gateway/api/projects/health
```

### Service Discovery

```bash
# Check service registration in Consul
kubectl port-forward service/consul 8500:8500 -n verifywise-dev
# Visit http://localhost:8500 to see registered services
```

### Monitoring

```bash
# Access Grafana dashboards
kubectl port-forward service/grafana 3000:3000 -n verifywise-dev
# Visit http://localhost:3000 (admin/admin)

# Access Prometheus
kubectl port-forward service/prometheus 9090:9090 -n verifywise-dev
# Visit http://localhost:9090

# Access Jaeger
kubectl port-forward service/jaeger 16686:16686 -n verifywise-dev
# Visit http://localhost:16686
```

## Scaling

### Horizontal Pod Autoscaling

```bash
# Enable HPA for services
kubectl autoscale deployment auth-service --cpu-percent=70 --min=2 --max=10 -n verifywise-dev
kubectl autoscale deployment project-service --cpu-percent=70 --min=2 --max=10 -n verifywise-dev
kubectl autoscale deployment risk-service --cpu-percent=70 --min=2 --max=10 -n verifywise-dev
```

### Manual Scaling

```bash
# Scale specific services
kubectl scale deployment auth-service --replicas=3 -n verifywise-dev
kubectl scale deployment project-service --replicas=5 -n verifywise-dev
```

## Troubleshooting

### Common Issues

1. **Service Not Starting**
   ```bash
   kubectl logs deployment/service-name -n verifywise-dev
   kubectl describe pod pod-name -n verifywise-dev
   ```

2. **Database Connection Issues**
   ```bash
   kubectl exec -it deployment/service-name -n verifywise-dev -- env | grep DB
   ```

3. **Service Discovery Issues**
   ```bash
   kubectl exec -it deployment/consul -n verifywise-dev -- consul members
   ```

4. **Event Bus Issues**
   ```bash
   kubectl logs deployment/rabbitmq -n verifywise-dev
   kubectl port-forward service/rabbitmq 15672:15672 -n verifywise-dev
   # Visit http://localhost:15672 (guest/guest)
   ```

### Rollback Procedures

```bash
# Rollback a deployment
kubectl rollout undo deployment/service-name -n verifywise-dev

# Check rollout status
kubectl rollout status deployment/service-name -n verifywise-dev

# View rollout history
kubectl rollout history deployment/service-name -n verifywise-dev
```

## Production Considerations

### High Availability

- Deploy across multiple availability zones
- Use persistent volumes for stateful services
- Configure resource requests and limits
- Set up pod disruption budgets

### Security

- Enable RBAC and network policies
- Use service mesh for mTLS
- Regular security scanning of images
- Secrets rotation policies

### Backup and Recovery

- Regular database backups
- Configuration backup procedures
- Disaster recovery testing
- Documentation of recovery procedures

---

**Last Updated**: $(date)
**Deployment Status**: Microservices Architecture ✅
EOF

    success "Deployment documentation updated"
}

# Update API reference documentation
update_api_docs() {
    log "Updating API reference documentation..."
    
    cat > "$API_DOC" << 'EOF'
# VerifyWise API Reference

## Overview

VerifyWise provides a comprehensive REST API for AI governance and compliance management. All API requests go through the API Gateway which handles authentication, routing, and rate limiting.

**Base URL**: `https://your-domain.com/api`
**Authentication**: JWT Bearer tokens

## Authentication

### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password"
}
```

**Response**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 3600,
  "user": {
    "id": "user-id",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "roles": ["user"]
  }
}
```

### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password",
  "firstName": "John",
  "lastName": "Doe"
}
```

## Auth Service API

### Users
- `GET /api/users` - List users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user
- `GET /api/users/:id/roles` - Get user roles
- `PUT /api/users/:id/roles` - Update user roles

## Project Service API

### Projects
- `GET /api/projects` - List projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project by ID
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Assessments
- `GET /api/projects/:id/assessments` - List project assessments
- `POST /api/projects/:id/assessments` - Create assessment
- `GET /api/assessments/:id` - Get assessment by ID
- `PUT /api/assessments/:id` - Update assessment
- `DELETE /api/assessments/:id` - Delete assessment

### Tasks
- `GET /api/projects/:id/tasks` - List project tasks
- `POST /api/projects/:id/tasks` - Create task
- `GET /api/tasks/:id` - Get task by ID
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

## Risk Service API

### Risks
- `GET /api/risks` - List risks
- `POST /api/risks` - Create risk
- `GET /api/risks/:id` - Get risk by ID
- `PUT /api/risks/:id` - Update risk
- `DELETE /api/risks/:id` - Delete risk
- `GET /api/risks/:id/mitigations` - List risk mitigations
- `POST /api/risks/:id/mitigations` - Create mitigation

### Vendors
- `GET /api/vendors` - List vendors
- `POST /api/vendors` - Create vendor
- `GET /api/vendors/:id` - Get vendor by ID
- `PUT /api/vendors/:id` - Update vendor
- `DELETE /api/vendors/:id` - Delete vendor
- `GET /api/vendors/:id/risks` - List vendor risks
- `POST /api/vendors/:id/risks` - Create vendor risk

## Model Service API

### Models
- `GET /api/models` - List models
- `POST /api/models` - Register model
- `GET /api/models/:id` - Get model by ID
- `PUT /api/models/:id` - Update model
- `DELETE /api/models/:id` - Delete model
- `GET /api/models/:id/versions` - List model versions
- `POST /api/models/:id/versions` - Create model version
- `GET /api/models/:id/metrics` - Get model metrics
- `POST /api/models/:id/metrics` - Record model metrics

## Policy Service API

### Policies
- `GET /api/policies` - List policies
- `POST /api/policies` - Create policy
- `GET /api/policies/:id` - Get policy by ID
- `PUT /api/policies/:id` - Update policy
- `DELETE /api/policies/:id` - Delete policy
- `GET /api/policies/:id/versions` - List policy versions
- `POST /api/policies/:id/versions` - Create policy version

### Policy Templates
- `GET /api/policy-templates` - List policy templates
- `GET /api/policy-templates/:id` - Get policy template by ID

### Compliance Frameworks
- `GET /api/compliance-frameworks` - List compliance frameworks
- `GET /api/compliance-frameworks/:id` - Get compliance framework by ID

## Evaluation Service API

### Evaluations
- `POST /api/evaluations` - Create evaluation
- `GET /api/evaluations/:id` - Get evaluation by ID
- `GET /api/evaluations/:id/results` - Get evaluation results
- `POST /api/evaluations/:id/run` - Run evaluation

### Test Suites
- `GET /api/test-suites` - List test suites
- `POST /api/test-suites` - Create test suite
- `GET /api/test-suites/:id` - Get test suite by ID
- `POST /api/test-suites/:id/run` - Run test suite

### Benchmarks
- `GET /api/benchmarks` - List benchmarks
- `GET /api/benchmarks/:id` - Get benchmark by ID

## Notification Service API

### Notifications
- `POST /api/notifications` - Send notification
- `GET /api/notifications` - List notifications
- `GET /api/notifications/:id` - Get notification by ID

### Integrations
- `GET /api/integrations` - List integrations
- `POST /api/integrations` - Create integration
- `GET /api/integrations/:id` - Get integration by ID
- `PUT /api/integrations/:id` - Update integration
- `DELETE /api/integrations/:id` - Delete integration

### Webhooks
- `GET /api/webhooks` - List webhooks
- `POST /api/webhooks` - Create webhook
- `GET /api/webhooks/:id` - Get webhook by ID
- `PUT /api/webhooks/:id` - Update webhook
- `DELETE /api/webhooks/:id` - Delete webhook

### Automation Rules
- `GET /api/automation-rules` - List automation rules
- `POST /api/automation-rules` - Create automation rule
- `GET /api/automation-rules/:id` - Get automation rule by ID
- `PUT /api/automation-rules/:id` - Update automation rule
- `DELETE /api/automation-rules/:id` - Delete automation rule

## Reporting Service API

### Dashboards
- `GET /api/dashboard/executive` - Get executive dashboard
- `GET /api/dashboard/operational` - Get operational dashboard
- `GET /api/dashboard/custom/:id` - Get custom dashboard

### Reports
- `GET /api/reports` - List reports
- `POST /api/reports` - Generate report
- `GET /api/reports/:id` - Get report by ID
- `GET /api/reports/:id/download` - Download report

### Activity Logs
- `GET /api/activity-logs` - List activity logs
- `GET /api/activity-logs/:entityType/:entityId` - Get entity activity logs

### Metrics
- `GET /api/metrics/summary` - Get metrics summary
- `GET /api/metrics/:type` - Get metrics by type

## Error Responses

All API endpoints return consistent error responses:

```json
{
  "error": "Error Type",
  "message": "Human readable error message",
  "code": "ERROR_CODE",
  "details": {
    "field": "Additional error details"
  }
}
```

### Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `500` - Internal Server Error

## Rate Limiting

API requests are rate limited:
- **General API**: 100 requests per minute per IP
- **Authentication**: 20 requests per minute per IP

Rate limit headers are included in responses:
- `X-RateLimit-Limit`: Request limit per window
- `X-RateLimit-Remaining`: Remaining requests in window
- `X-RateLimit-Reset`: Time when window resets

## Pagination

List endpoints support pagination:

```http
GET /api/projects?page=1&limit=20&sort=createdAt&order=desc
```

**Parameters**:
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 100)
- `sort`: Sort field (default: createdAt)
- `order`: Sort order (asc/desc, default: desc)

**Response**:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "pages": 8
  }
}
```

## Filtering and Search

Many endpoints support filtering and search:

```http
GET /api/projects?status=active&search=AI&category=healthcare
```

## Webhooks

VerifyWise can send webhooks for various events:

### Event Types
- `user.registered`
- `project.created`
- `project.updated`
- `assessment.completed`
- `risk.identified`
- `policy.published`
- `evaluation.completed`

### Webhook Payload
```json
{
  "id": "event-id",
  "type": "project.created",
  "timestamp": "2024-01-19T10:30:00Z",
  "data": {
    "project": {
      "id": "project-id",
      "name": "AI Project",
      "status": "active"
    }
  }
}
```

---

**Last Updated**: $(date)
**API Version**: v1
**Architecture**: Microservices ✅
EOF

    success "API reference documentation updated"
}

# Main execution
main() {
    log "Updating architecture documentation after microservices migration..."
    
    update_architecture_docs
    update_deployment_docs
    update_api_docs
    
    success "🎉 All documentation updated successfully!"
    log "Updated files:"
    log "- $ARCHITECTURE_DOC"
    log "- $DEPLOYMENT_DOC"
    log "- $API_DOC"
    
    log "Next steps:"
    log "1. Review the updated documentation"
    log "2. Commit changes to version control"
    log "3. Update team wikis and knowledge bases"
    log "4. Share with stakeholders"
}

# Execute main function
main "$@"