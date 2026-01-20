# VerifyWise Staging Environment

This directory contains the staging deployment configuration and scripts for the VerifyWise microservices architecture.

## Overview

The staging environment is designed to closely mirror production while providing a safe space for testing and validation before production deployment. It includes all microservices, infrastructure components, and monitoring tools.

## Architecture

### Namespaces

- `verifywise-staging`: Main application services
- `verifywise-infra-staging`: Infrastructure services (API Gateway, RabbitMQ)
- `verifywise-data-staging`: Data services (PostgreSQL, Redis)
- `verifywise-monitoring-staging`: Monitoring stack (Prometheus, Grafana)

### Services Deployed

1. **Auth Service** - Authentication and authorization
2. **Project Service** - Project and assessment management
3. **Risk Service** - Risk management and vendor risks
4. **Model Service** - AI model inventory and management
5. **Policy Service** - Policy management and compliance
6. **Evaluation Service** - LLM evaluation and testing
7. **Notification Service** - Notifications and integrations
8. **Reporting Service** - Reports and analytics

### Infrastructure Components

- **API Gateway** - Kong-based routing and load balancing
- **PostgreSQL** - Primary database for all services
- **Redis** - Caching and session storage
- **RabbitMQ** - Message queue for event-driven communication
- **Prometheus** - Metrics collection and monitoring
- **Grafana** - Visualization and dashboards

## Quick Start

### Prerequisites

- Kubernetes cluster (v1.25+)
- kubectl configured and connected to cluster
- helm v3.8+
- curl (for testing)

### Deploy to Staging

```bash
# Deploy everything
./deploy-staging.sh

# Or deploy components individually
./deploy-staging.sh namespaces
./deploy-staging.sh databases
./deploy-staging.sh infrastructure
./deploy-staging.sh services
./deploy-staging.sh monitoring
```

### Run Tests

```bash
# Run all tests
./test-staging-deployment.sh

# Run specific test categories
./test-staging-deployment.sh health
./test-staging-deployment.sh database
./test-staging-deployment.sh monitoring
./test-staging-deployment.sh scaling
./test-staging-deployment.sh rollback
./test-staging-deployment.sh load
./test-staging-deployment.sh security
```

## Testing Strategy

The staging environment includes comprehensive testing:

### 1. Health Checks
- Service health endpoints
- Database connectivity
- Message queue connectivity
- API Gateway routing

### 2. Functional Tests
- Service-to-service communication
- Data persistence
- Service discovery
- Authentication flows

### 3. Operational Tests
- Service scaling (up and down)
- Rolling updates
- Rollback procedures
- Resource constraints

### 4. Performance Tests
- Basic load testing
- Concurrent request handling
- Response time validation

### 5. Security Tests
- Non-root container execution
- Network policy validation
- Resource limit enforcement

### 6. Monitoring Tests
- Prometheus metrics collection
- Grafana dashboard accessibility
- Alert manager functionality

## Access Information

### Services

All services are accessible via port-forwarding:

```bash
# API Gateway
kubectl port-forward -n verifywise-staging service/api-gateway 8080:80

# Individual services
kubectl port-forward -n verifywise-staging service/auth-service 8001:80
kubectl port-forward -n verifywise-staging service/project-service 8003:80
kubectl port-forward -n verifywise-staging service/risk-service 8004:80
kubectl port-forward -n verifywise-staging service/model-service 8005:80
kubectl port-forward -n verifywise-staging service/policy-service 8006:80
kubectl port-forward -n verifywise-staging service/evaluation-service 8000:80
kubectl port-forward -n verifywise-staging service/notification-service 8007:80
kubectl port-forward -n verifywise-staging service/reporting-service 8008:80
```

### Monitoring

```bash
# Grafana (admin/staging_admin)
kubectl port-forward -n verifywise-monitoring-staging service/grafana 3000:3000

# Prometheus
kubectl port-forward -n verifywise-monitoring-staging service/prometheus 9090:9090

# RabbitMQ Management (verifywise/staging_password)
kubectl port-forward -n verifywise-infra-staging service/rabbitmq 15672:15672
```

### Databases

```bash
# PostgreSQL
kubectl port-forward -n verifywise-data-staging service/postgres 5432:5432

# Redis
kubectl port-forward -n verifywise-data-staging service/redis 6379:6379
```

## API Testing

### Health Checks

```bash
# API Gateway health
curl http://localhost:8080/health

# Service health through gateway
curl http://localhost:8080/api/auth/health
curl http://localhost:8080/api/projects/health
curl http://localhost:8080/api/risks/health
curl http://localhost:8080/api/models/health
curl http://localhost:8080/api/policies/health
curl http://localhost:8080/api/evaluations/health
curl http://localhost:8080/api/notifications/health
curl http://localhost:8080/api/reports/health
```

### Sample API Calls

```bash
# Register a user
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123","firstName":"Test","lastName":"User"}'

# Login
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Create a project (with auth token)
curl -X POST http://localhost:8080/api/projects \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"Test Project","description":"A test project for staging"}'
```

## Configuration

### Environment Variables

Services are configured with staging-specific environment variables:

- `NODE_ENV=staging`
- `DATABASE_URL=postgresql://verifywise:staging_password@postgres.verifywise-data-staging.svc.cluster.local:5432/verifywise_staging`
- `REDIS_URL=redis://redis.verifywise-data-staging.svc.cluster.local:6379`
- `RABBITMQ_URL=amqp://verifywise:staging_password@rabbitmq.verifywise-infra-staging.svc.cluster.local:5672`
- `JWT_SECRET=staging_jwt_secret_key`
- `LOG_LEVEL=info`

### Resource Limits

Each service has defined resource limits:

- **CPU Request**: 100m
- **CPU Limit**: 250m
- **Memory Request**: 256Mi
- **Memory Limit**: 512Mi

Database and infrastructure services have higher limits based on their requirements.

## Troubleshooting

### Common Issues

#### Pods Not Starting

```bash
# Check pod status
kubectl get pods -n verifywise-staging

# Check pod logs
kubectl logs -n verifywise-staging <pod-name>

# Describe pod for events
kubectl describe pod -n verifywise-staging <pod-name>
```

#### Service Connectivity Issues

```bash
# Check service endpoints
kubectl get endpoints -n verifywise-staging

# Test internal connectivity
kubectl exec -n verifywise-staging -it <pod-name> -- curl http://service-name/health
```

#### Database Connection Issues

```bash
# Check database pod
kubectl get pods -n verifywise-data-staging

# Test database connection
kubectl exec -n verifywise-data-staging -it deployment/postgres -- psql -U verifywise -d verifywise_staging -c "SELECT 1;"
```

### Logs

```bash
# View service logs
kubectl logs -n verifywise-staging deployment/auth-service
kubectl logs -n verifywise-staging deployment/project-service

# Follow logs in real-time
kubectl logs -n verifywise-staging -f deployment/auth-service

# View logs from all containers in a deployment
kubectl logs -n verifywise-staging deployment/auth-service --all-containers=true
```

### Resource Usage

```bash
# Check resource usage
kubectl top pods -n verifywise-staging
kubectl top nodes

# Check resource quotas
kubectl describe resourcequota -n verifywise-staging
```

## Cleanup

To remove the staging environment:

```bash
# Delete all staging namespaces (this will delete everything)
kubectl delete namespace verifywise-staging
kubectl delete namespace verifywise-infra-staging
kubectl delete namespace verifywise-data-staging
kubectl delete namespace verifywise-monitoring-staging

# Or delete specific components
kubectl delete -f <manifest-file>
```

## Next Steps

After successful staging deployment and testing:

1. **Review Test Results** - Ensure all tests pass
2. **Performance Validation** - Run load tests and validate performance
3. **Security Review** - Conduct security audit
4. **Documentation Update** - Update any configuration changes
5. **Production Deployment** - Proceed with production deployment

## Support

For issues with the staging environment:

1. Check the troubleshooting section above
2. Review pod logs and events
3. Validate configuration and resource limits
4. Test individual components in isolation
5. Consult the main deployment documentation

## Files

- `deploy-staging.sh` - Main deployment script
- `test-staging-deployment.sh` - Comprehensive test suite
- `README.md` - This documentation file

## Related Documentation

- [Production Deployment Guide](../production/PRODUCTION_DEPLOYMENT_GUIDE.md)
- [Microservices Architecture Overview](../microservices/ARCHITECTURE_OVERVIEW.md)
- [Monitoring and Troubleshooting Guide](../microservices/MONITORING_TROUBLESHOOTING_GUIDE.md)
- [Rollback Procedures](../microservices/ROLLBACK_PROCEDURES.md)