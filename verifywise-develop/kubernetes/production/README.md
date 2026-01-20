# Production Deployment for VerifyWise Microservices

This directory contains production-ready Kubernetes manifests for deploying the VerifyWise microservices architecture.

## Directory Structure

```
production/
├── README.md                           # This file
├── namespaces/                         # Namespace and RBAC configurations
├── secrets/                            # Production secrets (encrypted)
├── databases/                          # Database configurations
├── infrastructure/                     # Core infrastructure services
├── services/                           # Microservice deployments
├── monitoring/                         # Production monitoring setup
├── backup/                             # Backup and disaster recovery
├── ingress/                           # Ingress and load balancer configs
└── scripts/                           # Deployment and management scripts
```

## Prerequisites

1. Kubernetes cluster (v1.25+) with sufficient resources
2. kubectl configured with cluster admin access
3. Helm 3.x installed
4. External secrets operator (for secret management)
5. Cert-manager (for TLS certificates)
6. Ingress controller (NGINX or similar)

## Deployment Order

1. **Namespaces and RBAC**: `kubectl apply -f namespaces/`
2. **Secrets**: Configure external secrets or apply encrypted secrets
3. **Databases**: Deploy PostgreSQL and Redis clusters
4. **Infrastructure**: Deploy core services (API Gateway, Event Bus, etc.)
5. **Services**: Deploy microservices in dependency order
6. **Monitoring**: Deploy monitoring and alerting stack
7. **Ingress**: Configure external access
8. **Backup**: Set up backup and disaster recovery

## Security Considerations

- All secrets are managed via external secret management system
- Network policies restrict inter-service communication
- Pod security policies enforce security standards
- TLS encryption for all external and internal communication
- Regular security scanning and updates

## Monitoring and Alerting

- Prometheus for metrics collection
- Grafana for visualization
- AlertManager for alerting
- Jaeger for distributed tracing
- Loki for log aggregation

## Backup and Disaster Recovery

- Automated database backups to external storage
- Configuration backups
- Disaster recovery procedures documented
- Regular restore testing

## Scaling

- Horizontal Pod Autoscaling (HPA) configured for all services
- Vertical Pod Autoscaling (VPA) for resource optimization
- Cluster autoscaling for node management

## Support

For deployment issues, refer to the troubleshooting guide or contact the platform team.