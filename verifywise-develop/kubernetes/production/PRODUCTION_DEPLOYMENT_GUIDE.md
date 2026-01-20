# VerifyWise Production Deployment Guide

This guide provides comprehensive instructions for deploying VerifyWise microservices to production.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Pre-Deployment Checklist](#pre-deployment-checklist)
3. [Deployment Process](#deployment-process)
4. [Post-Deployment Verification](#post-deployment-verification)
5. [Monitoring and Alerting](#monitoring-and-alerting)
6. [Backup and Disaster Recovery](#backup-and-disaster-recovery)
7. [Security Configuration](#security-configuration)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### Infrastructure Requirements

- **Kubernetes Cluster**: v1.25+ with sufficient resources
  - Minimum 3 worker nodes
  - 32 vCPUs and 64GB RAM total
  - 500GB+ storage with fast SSD storage class
- **Load Balancer**: AWS ALB/NLB, GCP Load Balancer, or similar
- **DNS**: Configured domain with SSL certificates
- **Container Registry**: Docker Hub, ECR, GCR, or similar

### Required Tools

- `kubectl` v1.25+
- `helm` v3.8+
- `aws-cli` v2.0+ (if using AWS)
- `docker` v20.0+

### External Services

- **Secret Management**: AWS Secrets Manager, Azure Key Vault, or HashiCorp Vault
- **Object Storage**: AWS S3, GCS, or Azure Blob Storage for backups
- **Monitoring**: External monitoring service (optional)
- **Email Service**: SMTP, SES, or similar for notifications

## Pre-Deployment Checklist

### 1. Environment Preparation

- [ ] Kubernetes cluster is provisioned and accessible
- [ ] Storage classes are configured (`fast-ssd` recommended)
- [ ] Ingress controller is installed (NGINX, Kong, etc.)
- [ ] Cert-manager is installed for TLS certificates
- [ ] External Secrets Operator is installed

### 2. Secret Management

- [ ] External secret store is configured (AWS Secrets Manager, etc.)
- [ ] All required secrets are stored:
  - Database passwords
  - JWT secrets
  - OAuth client credentials
  - API keys
  - TLS certificates
- [ ] Service accounts have proper IAM roles for secret access

### 3. Network Configuration

- [ ] DNS records are configured
- [ ] SSL certificates are obtained
- [ ] Firewall rules allow necessary traffic
- [ ] Network policies are reviewed

### 4. Backup Configuration

- [ ] S3 bucket (or equivalent) is created for backups
- [ ] Backup service account has proper permissions
- [ ] Backup retention policies are configured

## Deployment Process

### Step 1: Clone and Prepare

```bash
# Clone the repository
git clone <repository-url>
cd verifywise-develop/kubernetes/production

# Review and customize configuration files
# Update external secret references
# Update domain names and endpoints
```

### Step 2: Deploy Infrastructure

```bash
# Deploy everything at once
./scripts/deploy-production.sh

# Or deploy step by step
./scripts/deploy-production.sh namespaces
./scripts/deploy-production.sh secrets
./scripts/deploy-production.sh databases
./scripts/deploy-production.sh infrastructure
./scripts/deploy-production.sh services
./scripts/deploy-production.sh monitoring
./scripts/deploy-production.sh backup
```

### Step 3: Configure External Access

```bash
# Apply ingress configuration
kubectl apply -f ingress/production-ingress.yaml

# Get load balancer IP/hostname
kubectl get services -n verifywise-infra kong-proxy
```

### Step 4: Update DNS

Point your domain to the load balancer:
```
api.verifywise.ai -> <load-balancer-ip>
app.verifywise.ai -> <load-balancer-ip>
```

## Post-Deployment Verification

### 1. Health Checks

```bash
# Check all pods are running
kubectl get pods -A | grep verifywise

# Check services are accessible
kubectl get services -A | grep verifywise

# Run comprehensive health check
./scripts/deploy-production.sh health
```

### 2. Service Connectivity

```bash
# Test API Gateway
curl -k https://api.verifywise.ai/health

# Test individual services through gateway
curl -k https://api.verifywise.ai/api/auth/health
curl -k https://api.verifywise.ai/api/projects/health
```

### 3. Database Connectivity

```bash
# Test database connections
kubectl exec -n verifywise-data -it postgres-cluster-1 -- psql -U verifywise -d auth_service_db -c "SELECT 1;"
```

### 4. Monitoring Setup

```bash
# Access Grafana (port-forward for initial setup)
kubectl port-forward -n verifywise-monitoring svc/grafana 3000:3000

# Access Prometheus
kubectl port-forward -n verifywise-monitoring svc/prometheus 9090:9090
```

## Monitoring and Alerting

### Grafana Dashboards

1. **Service Overview Dashboard**
   - Request rates and latencies
   - Error rates
   - Service availability

2. **Infrastructure Dashboard**
   - Node resource usage
   - Pod resource consumption
   - Storage utilization

3. **Business Metrics Dashboard**
   - User registrations
   - Project creation rates
   - Assessment completions

### Key Alerts

- Service down alerts
- High error rate alerts
- Resource exhaustion alerts
- Database connection issues
- Backup failure alerts

### Alert Channels

Configure alerts to be sent to:
- Slack channels
- Email lists
- PagerDuty (for critical alerts)

## Backup and Disaster Recovery

### Backup Strategy

1. **Database Backups**
   - Daily automated backups at 2 AM UTC
   - 30-day retention for regular backups
   - 1-year retention for monthly archives

2. **Configuration Backups**
   - Daily backup of all Kubernetes configurations
   - Version-controlled infrastructure as code

3. **Volume Snapshots**
   - Weekly snapshots of persistent volumes
   - Cross-region replication for critical data

### Disaster Recovery Procedures

```bash
# Test disaster recovery procedures
./scripts/disaster-recovery.sh test

# List available backups
./scripts/disaster-recovery.sh list-backups

# Restore from backup (if needed)
./scripts/disaster-recovery.sh full-recovery 20240115
```

### Recovery Time Objectives (RTO)

- **Database Recovery**: < 2 hours
- **Full Service Recovery**: < 4 hours
- **Configuration Recovery**: < 30 minutes

### Recovery Point Objectives (RPO)

- **Database Data**: < 24 hours
- **Configuration Changes**: < 24 hours
- **User Data**: < 1 hour (with continuous replication)

## Security Configuration

### Network Security

- Network policies restrict inter-pod communication
- TLS encryption for all external and internal traffic
- Service mesh (Istio) for additional security layers

### Pod Security

- Pod Security Standards enforced
- Non-root containers
- Read-only root filesystems
- Resource limits and requests

### Secret Management

- External secret management (no secrets in Git)
- Automatic secret rotation
- Least privilege access principles

### Compliance

- SOC 2 Type II compliance
- GDPR compliance for EU users
- Regular security audits and penetration testing

## Troubleshooting

### Common Issues

#### 1. Pods Not Starting

```bash
# Check pod status and events
kubectl describe pod <pod-name> -n verifywise-prod

# Check logs
kubectl logs <pod-name> -n verifywise-prod

# Check resource constraints
kubectl top pods -n verifywise-prod
```

#### 2. Service Connectivity Issues

```bash
# Check service endpoints
kubectl get endpoints -n verifywise-prod

# Test internal connectivity
kubectl exec -n verifywise-prod -it <pod-name> -- curl http://service-name:port/health
```

#### 3. Database Connection Issues

```bash
# Check database pod status
kubectl get pods -n verifywise-data

# Check database logs
kubectl logs -n verifywise-data postgres-cluster-1

# Test database connectivity
kubectl exec -n verifywise-data -it postgres-cluster-1 -- pg_isready
```

#### 4. External Secret Issues

```bash
# Check external secret status
kubectl get externalsecrets -n verifywise-prod

# Check secret store connectivity
kubectl describe secretstore aws-secrets-store -n verifywise-prod
```

### Performance Issues

#### High Latency

1. Check resource utilization
2. Review database query performance
3. Analyze network latency
4. Check for resource contention

#### High Error Rates

1. Check application logs
2. Review recent deployments
3. Check external service dependencies
4. Verify configuration changes

### Scaling Issues

```bash
# Check HPA status
kubectl get hpa -n verifywise-prod

# Check resource metrics
kubectl top pods -n verifywise-prod

# Manual scaling (if needed)
kubectl scale deployment auth-service --replicas=5 -n verifywise-prod
```

## Maintenance Procedures

### Regular Maintenance

1. **Weekly**
   - Review monitoring dashboards
   - Check backup success
   - Review security alerts

2. **Monthly**
   - Update container images
   - Review resource utilization
   - Test disaster recovery procedures

3. **Quarterly**
   - Security audit
   - Performance review
   - Capacity planning

### Update Procedures

1. **Rolling Updates**
   ```bash
   # Update service image
   kubectl set image deployment/auth-service auth-service=verifywise/auth-service:v1.2.0 -n verifywise-prod
   
   # Monitor rollout
   kubectl rollout status deployment/auth-service -n verifywise-prod
   ```

2. **Rollback Procedures**
   ```bash
   # Rollback to previous version
   kubectl rollout undo deployment/auth-service -n verifywise-prod
   ```

## Support and Escalation

### Support Levels

1. **Level 1**: Basic monitoring and alerting
2. **Level 2**: Application-specific troubleshooting
3. **Level 3**: Infrastructure and architecture issues

### Escalation Procedures

1. **Critical Issues** (Service Down)
   - Immediate escalation to on-call engineer
   - Incident response team activation

2. **High Priority Issues** (Performance Degradation)
   - Escalation within 30 minutes
   - Regular status updates

3. **Medium/Low Priority Issues**
   - Standard support queue
   - Response within business hours

### Contact Information

- **Operations Team**: ops@verifywise.ai
- **Security Team**: security@verifywise.ai
- **On-Call Engineer**: +1-XXX-XXX-XXXX

---

## Appendix

### Resource Requirements

| Component | CPU Request | CPU Limit | Memory Request | Memory Limit | Storage |
|-----------|-------------|-----------|----------------|--------------|---------|
| Auth Service | 500m | 1000m | 512Mi | 1Gi | - |
| Project Service | 500m | 1000m | 512Mi | 1Gi | - |
| Risk Service | 500m | 1000m | 512Mi | 1Gi | - |
| Model Service | 500m | 1000m | 512Mi | 1Gi | - |
| Policy Service | 500m | 1000m | 512Mi | 1Gi | - |
| Evaluation Service | 1000m | 2000m | 1Gi | 2Gi | - |
| Notification Service | 250m | 500m | 256Mi | 512Mi | - |
| Reporting Service | 500m | 1000m | 512Mi | 1Gi | - |
| PostgreSQL | 1000m | 2000m | 2Gi | 4Gi | 100Gi |
| Redis | 500m | 1000m | 1Gi | 2Gi | 10Gi |
| Kong API Gateway | 500m | 1000m | 512Mi | 1Gi | - |
| RabbitMQ | 500m | 1000m | 1Gi | 2Gi | 20Gi |
| Prometheus | 2000m | 4000m | 4Gi | 8Gi | 100Gi |
| Grafana | 250m | 500m | 256Mi | 512Mi | 10Gi |

### Network Ports

| Service | Port | Protocol | Purpose |
|---------|------|----------|---------|
| API Gateway | 80/443 | HTTP/HTTPS | External access |
| Auth Service | 3001 | HTTP | Internal API |
| Project Service | 3003 | HTTP | Internal API |
| Risk Service | 3004 | HTTP | Internal API |
| Model Service | 3005 | HTTP | Internal API |
| Policy Service | 3006 | HTTP | Internal API |
| Evaluation Service | 8000 | HTTP | Internal API |
| Notification Service | 3007 | HTTP | Internal API |
| Reporting Service | 3008 | HTTP | Internal API |
| PostgreSQL | 5432 | TCP | Database |
| Redis | 6379 | TCP | Cache |
| RabbitMQ | 5672 | AMQP | Message Queue |
| Prometheus | 9090 | HTTP | Metrics |
| Grafana | 3000 | HTTP | Dashboards |