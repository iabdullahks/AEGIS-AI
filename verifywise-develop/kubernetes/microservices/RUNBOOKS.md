# VerifyWise Microservices Runbooks

## Table of Contents
- [Overview](#overview)
- [Service Management](#service-management)
- [Database Operations](#database-operations)
- [Scaling Operations](#scaling-operations)
- [Deployment Operations](#deployment-operations)
- [Backup and Recovery](#backup-and-recovery)
- [Security Operations](#security-operations)
- [Monitoring Operations](#monitoring-operations)
- [Incident Response](#incident-response)
- [Maintenance Operations](#maintenance-operations)

## Overview

This document contains step-by-step runbooks for common operational tasks in the VerifyWise microservices environment. Each runbook includes prerequisites, detailed steps, verification procedures, and rollback instructions.

### Runbook Format
Each runbook follows this structure:
- **Purpose**: What the runbook accomplishes
- **Prerequisites**: Required access, tools, and conditions
- **Steps**: Detailed step-by-step instructions
- **Verification**: How to confirm success
- **Rollback**: How to undo changes if needed
- **Troubleshooting**: Common issues and solutions

## Service Management

### Runbook 1: Restart a Microservice

**Purpose**: Restart a specific microservice to resolve issues or apply configuration changes.

**Prerequisites**:
- kubectl access to the cluster
- Appropriate RBAC permissions
- Service name and namespace

**Steps**:
```bash
# 1. Identify the service deployment
kubectl get deployments -n verifywise-prod | grep auth-service

# 2. Check current pod status
kubectl get pods -l app=auth-service -n verifywise-prod

# 3. Restart the deployment
kubectl rollout restart deployment/auth-service -n verifywise-prod

# 4. Monitor the rollout
kubectl rollout status deployment/auth-service -n verifywise-prod

# 5. Verify new pods are running
kubectl get pods -l app=auth-service -n verifywise-prod
```

**Verification**:
```bash
# Check pod status
kubectl get pods -l app=auth-service -n verifywise-prod

# Test health endpoint
kubectl exec -it $(kubectl get pods -l app=auth-service -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- curl http://localhost:3000/health

# Check logs for errors
kubectl logs -l app=auth-service -n verifywise-prod --tail=50
```

**Rollback**:
```bash
# If issues occur, rollback to previous version
kubectl rollout undo deployment/auth-service -n verifywise-prod
kubectl rollout status deployment/auth-service -n verifywise-prod
```

**Troubleshooting**:
- If pods fail to start, check resource limits and requests
- If health checks fail, verify configuration and dependencies
- If rollout hangs, check for resource constraints

### Runbook 2: Update Service Configuration

**Purpose**: Update configuration for a microservice without changing the application code.

**Prerequisites**:
- kubectl access to the cluster
- Configuration changes prepared
- Understanding of service dependencies

**Steps**:
```bash
# 1. Backup current configuration
kubectl get configmap auth-service-config -n verifywise-prod -o yaml > auth-service-config-backup.yaml

# 2. Update the ConfigMap
kubectl edit configmap auth-service-config -n verifywise-prod

# 3. Restart the service to pick up new configuration
kubectl rollout restart deployment/auth-service -n verifywise-prod

# 4. Monitor the rollout
kubectl rollout status deployment/auth-service -n verifywise-prod
```

**Verification**:
```bash
# Verify configuration is loaded
kubectl exec -it $(kubectl get pods -l app=auth-service -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- env | grep CONFIG

# Check application logs for configuration loading
kubectl logs -l app=auth-service -n verifywise-prod --tail=100 | grep -i config

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health
```

**Rollback**:
```bash
# Restore previous configuration
kubectl apply -f auth-service-config-backup.yaml

# Restart service
kubectl rollout restart deployment/auth-service -n verifywise-prod
```

### Runbook 3: Scale Service Replicas

**Purpose**: Increase or decrease the number of replicas for a service to handle load changes.

**Prerequisites**:
- kubectl access to the cluster
- Understanding of service resource requirements
- Monitoring tools to assess impact

**Steps**:
```bash
# 1. Check current replica count
kubectl get deployment auth-service -n verifywise-prod

# 2. Scale the deployment
kubectl scale deployment auth-service --replicas=5 -n verifywise-prod

# 3. Monitor the scaling process
kubectl get pods -l app=auth-service -n verifywise-prod -w

# 4. Wait for all replicas to be ready
kubectl wait --for=condition=available deployment/auth-service --timeout=300s -n verifywise-prod
```

**Verification**:
```bash
# Check all replicas are running
kubectl get deployment auth-service -n verifywise-prod

# Verify load distribution
kubectl get endpoints auth-service -n verifywise-prod

# Monitor resource usage
kubectl top pods -l app=auth-service -n verifywise-prod
```

**Rollback**:
```bash
# Scale back to previous replica count
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod
```

## Database Operations

### Runbook 4: Database Backup

**Purpose**: Create a backup of a service database for disaster recovery or migration.

**Prerequisites**:
- kubectl access to the cluster
- Sufficient storage space for backup
- Database credentials

**Steps**:
```bash
# 1. Identify the database pod
kubectl get pods -l app.kubernetes.io/name=postgresql -n verifywise-prod | grep auth

# 2. Create backup directory
mkdir -p /backups/$(date +%Y%m%d)

# 3. Create database backup
kubectl exec postgresql-auth-0 -n verifywise-prod -- pg_dump -U postgres auth_db > /backups/$(date +%Y%m%d)/auth_db_backup.sql

# 4. Compress the backup
gzip /backups/$(date +%Y%m%d)/auth_db_backup.sql

# 5. Verify backup file
ls -la /backups/$(date +%Y%m%d)/
```

**Verification**:
```bash
# Check backup file size (should not be empty)
ls -lh /backups/$(date +%Y%m%d)/auth_db_backup.sql.gz

# Test backup integrity (optional)
gunzip -c /backups/$(date +%Y%m%d)/auth_db_backup.sql.gz | head -20
```

**Troubleshooting**:
- If backup fails, check database connectivity and permissions
- If backup is empty, verify database has data
- If compression fails, check disk space

### Runbook 5: Database Restore

**Purpose**: Restore a database from a backup file.

**Prerequisites**:
- kubectl access to the cluster
- Valid backup file
- Database credentials
- **WARNING**: This will overwrite existing data

**Steps**:
```bash
# 1. Stop the service to prevent data corruption
kubectl scale deployment auth-service --replicas=0 -n verifywise-prod

# 2. Verify service is stopped
kubectl get pods -l app=auth-service -n verifywise-prod

# 3. Drop existing database (CAUTION!)
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres -c "DROP DATABASE IF EXISTS auth_db;"

# 4. Create new database
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres -c "CREATE DATABASE auth_db;"

# 5. Restore from backup
gunzip -c /backups/20240119/auth_db_backup.sql.gz | kubectl exec -i postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db

# 6. Restart the service
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod
```

**Verification**:
```bash
# Check database tables
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "\dt"

# Verify data integrity
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "SELECT COUNT(*) FROM users;"

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/users
```

**Rollback**:
- If restore fails, restore from a different backup
- If service doesn't start, check logs and configuration
- Consider restoring from automated backups

### Runbook 6: Database Migration

**Purpose**: Apply database schema migrations to update the database structure.

**Prerequisites**:
- kubectl access to the cluster
- Migration scripts prepared and tested
- Database backup completed

**Steps**:
```bash
# 1. Create backup before migration
kubectl exec postgresql-auth-0 -n verifywise-prod -- pg_dump -U postgres auth_db > /backups/pre-migration-$(date +%Y%m%d_%H%M%S).sql

# 2. Scale down service to prevent conflicts
kubectl scale deployment auth-service --replicas=0 -n verifywise-prod

# 3. Copy migration files to pod
kubectl cp ./migrations/ postgresql-auth-0:/tmp/migrations/ -n verifywise-prod

# 4. Run migrations
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -f /tmp/migrations/001_add_user_preferences.sql

# 5. Verify migration
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "\d user_preferences"

# 6. Scale service back up
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod
```

**Verification**:
```bash
# Check migration was applied
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1;"

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/users/me/preferences
```

**Rollback**:
```bash
# If migration fails, restore from backup
gunzip -c /backups/pre-migration-*.sql | kubectl exec -i postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db
```

## Scaling Operations

### Runbook 7: Auto-scaling Configuration

**Purpose**: Configure horizontal pod autoscaling for a service based on CPU and memory usage.

**Prerequisites**:
- kubectl access to the cluster
- Metrics server installed
- Resource requests configured on pods

**Steps**:
```bash
# 1. Verify metrics server is running
kubectl get pods -n kube-system | grep metrics-server

# 2. Check current resource usage
kubectl top pods -l app=auth-service -n verifywise-prod

# 3. Create HPA configuration
cat <<EOF | kubectl apply -f -
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: auth-service-hpa
  namespace: verifywise-prod
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: auth-service
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
EOF

# 4. Verify HPA is created
kubectl get hpa auth-service-hpa -n verifywise-prod
```

**Verification**:
```bash
# Check HPA status
kubectl describe hpa auth-service-hpa -n verifywise-prod

# Monitor scaling events
kubectl get events --field-selector reason=SuccessfulRescale -n verifywise-prod

# Test scaling under load
kubectl run -i --tty load-generator --rm --image=busybox --restart=Never -- /bin/sh
# Inside the pod, run: while true; do wget -q -O- http://auth-service:3000/health; done
```

**Rollback**:
```bash
# Remove HPA
kubectl delete hpa auth-service-hpa -n verifywise-prod

# Manually scale to desired replicas
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod
```

### Runbook 8: Cluster Scaling

**Purpose**: Scale the Kubernetes cluster by adding or removing nodes.

**Prerequisites**:
- Cloud provider CLI tools (aws, gcloud, az)
- Cluster admin access
- Understanding of workload requirements

**Steps for AWS EKS**:
```bash
# 1. Check current node status
kubectl get nodes

# 2. Update node group size
aws eks update-nodegroup-config \
  --cluster-name verifywise-cluster \
  --nodegroup-name standard-workers \
  --scaling-config minSize=3,maxSize=6,desiredSize=4

# 3. Wait for nodes to be ready
kubectl get nodes -w

# 4. Verify new nodes are schedulable
kubectl describe nodes | grep -A 5 "Taints:"
```

**Verification**:
```bash
# Check all nodes are ready
kubectl get nodes

# Verify pods can be scheduled on new nodes
kubectl get pods -o wide --all-namespaces

# Check cluster resource capacity
kubectl describe nodes | grep -A 5 "Capacity:"
```

**Rollback**:
```bash
# Scale back down if needed
aws eks update-nodegroup-config \
  --cluster-name verifywise-cluster \
  --nodegroup-name standard-workers \
  --scaling-config minSize=2,maxSize=4,desiredSize=3
```

## Deployment Operations

### Runbook 9: Blue-Green Deployment

**Purpose**: Deploy a new version of a service using blue-green deployment strategy for zero-downtime updates.

**Prerequisites**:
- kubectl access to the cluster
- New service image built and pushed
- Load balancer or ingress configured

**Steps**:
```bash
# 1. Identify current deployment color
CURRENT_COLOR=$(kubectl get service auth-service -o jsonpath='{.spec.selector.color}' -n verifywise-prod)
NEW_COLOR="blue"
if [ "$CURRENT_COLOR" = "blue" ]; then
  NEW_COLOR="green"
fi

echo "Current: $CURRENT_COLOR, New: $NEW_COLOR"

# 2. Deploy new version with new color
kubectl patch deployment auth-service \
  -p '{"spec":{"template":{"metadata":{"labels":{"color":"'${NEW_COLOR}'"}}}}}' \
  -n verifywise-prod

# 3. Update image
kubectl set image deployment/auth-service auth-service=verifywise/auth-service:v2.0.0 -n verifywise-prod

# 4. Wait for rollout
kubectl rollout status deployment/auth-service -n verifywise-prod

# 5. Run smoke tests
./scripts/smoke-tests.sh $NEW_COLOR

# 6. Switch traffic if tests pass
if [ $? -eq 0 ]; then
  kubectl patch service auth-service \
    -p '{"spec":{"selector":{"color":"'${NEW_COLOR}'"}}}' \
    -n verifywise-prod
  echo "Traffic switched to $NEW_COLOR"
else
  echo "Smoke tests failed, keeping traffic on $CURRENT_COLOR"
  exit 1
fi
```

**Verification**:
```bash
# Check service selector
kubectl get service auth-service -o yaml -n verifywise-prod | grep -A 3 selector

# Test service endpoints
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health

# Monitor error rates
kubectl logs -l app=auth-service,color=$NEW_COLOR -n verifywise-prod --tail=100
```

**Rollback**:
```bash
# Switch traffic back to previous color
kubectl patch service auth-service \
  -p '{"spec":{"selector":{"color":"'${CURRENT_COLOR}'"}}}' \
  -n verifywise-prod
```

### Runbook 10: Canary Deployment

**Purpose**: Deploy a new version to a small percentage of traffic to test before full rollout.

**Prerequisites**:
- kubectl access to the cluster
- Service mesh or ingress controller supporting traffic splitting
- Monitoring tools for canary analysis

**Steps**:
```bash
# 1. Create canary deployment
kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service-canary
  namespace: verifywise-prod
spec:
  replicas: 1
  selector:
    matchLabels:
      app: auth-service
      version: canary
  template:
    metadata:
      labels:
        app: auth-service
        version: canary
    spec:
      containers:
      - name: auth-service
        image: verifywise/auth-service:canary
        ports:
        - containerPort: 3000
EOF

# 2. Configure traffic splitting (10% to canary)
kubectl apply -f - <<EOF
apiVersion: networking.istio.io/v1alpha3
kind: VirtualService
metadata:
  name: auth-service-vs
  namespace: verifywise-prod
spec:
  http:
  - route:
    - destination:
        host: auth-service
        subset: stable
      weight: 90
    - destination:
        host: auth-service
        subset: canary
      weight: 10
EOF

# 3. Monitor canary metrics for 30 minutes
for i in {1..30}; do
  echo "Monitoring minute $i/30..."
  ./scripts/check-canary-metrics.sh
  if [ $? -ne 0 ]; then
    echo "Canary metrics failed, rolling back..."
    kubectl delete deployment auth-service-canary -n verifywise-prod
    exit 1
  fi
  sleep 60
done

# 4. Promote canary to stable
kubectl patch deployment auth-service \
  --type='merge' \
  -p='{"spec":{"template":{"spec":{"containers":[{"name":"auth-service","image":"verifywise/auth-service:canary"}]}}}}' \
  -n verifywise-prod

# 5. Clean up canary deployment
kubectl delete deployment auth-service-canary -n verifywise-prod
```

**Verification**:
```bash
# Check deployment image
kubectl get deployment auth-service -o jsonpath='{.spec.template.spec.containers[0].image}' -n verifywise-prod

# Verify no canary deployments remain
kubectl get deployments -l version=canary -n verifywise-prod
```

**Rollback**:
```bash
# Remove canary deployment
kubectl delete deployment auth-service-canary -n verifywise-prod

# Rollback main deployment if needed
kubectl rollout undo deployment/auth-service -n verifywise-prod
```

## Backup and Recovery

### Runbook 11: Full System Backup

**Purpose**: Create a complete backup of all system components for disaster recovery.

**Prerequisites**:
- kubectl access to the cluster
- Sufficient storage space
- Backup storage location configured

**Steps**:
```bash
# 1. Create backup directory
BACKUP_DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/full-system-${BACKUP_DATE}"
mkdir -p $BACKUP_DIR

# 2. Backup all databases
services=("auth" "project" "risk" "model" "policy" "evaluation" "notification" "reporting")
for service in "${services[@]}"; do
  echo "Backing up ${service} database..."
  kubectl exec postgresql-${service}-0 -n verifywise-prod -- \
    pg_dump -U postgres ${service}_db > ${BACKUP_DIR}/${service}_db.sql
done

# 3. Backup Kubernetes configurations
kubectl get all --all-namespaces -o yaml > ${BACKUP_DIR}/k8s-resources.yaml
kubectl get configmaps --all-namespaces -o yaml > ${BACKUP_DIR}/configmaps.yaml
kubectl get secrets --all-namespaces -o yaml > ${BACKUP_DIR}/secrets.yaml

# 4. Backup persistent volumes
kubectl get pv -o yaml > ${BACKUP_DIR}/persistent-volumes.yaml
kubectl get pvc --all-namespaces -o yaml > ${BACKUP_DIR}/persistent-volume-claims.yaml

# 5. Backup monitoring data (if using persistent storage)
kubectl exec -n verifywise-monitoring prometheus-0 -- tar -czf /tmp/prometheus-data.tar.gz /prometheus
kubectl cp verifywise-monitoring/prometheus-0:/tmp/prometheus-data.tar.gz ${BACKUP_DIR}/prometheus-data.tar.gz

# 6. Compress entire backup
tar -czf ${BACKUP_DIR}.tar.gz ${BACKUP_DIR}
rm -rf ${BACKUP_DIR}

echo "Full system backup completed: ${BACKUP_DIR}.tar.gz"
```

**Verification**:
```bash
# Check backup file size
ls -lh ${BACKUP_DIR}.tar.gz

# Verify backup contents
tar -tzf ${BACKUP_DIR}.tar.gz | head -20

# Test database backup integrity
tar -xzf ${BACKUP_DIR}.tar.gz
head -20 ${BACKUP_DIR}/auth_db.sql
```

### Runbook 12: Disaster Recovery

**Purpose**: Restore the entire system from backup after a disaster.

**Prerequisites**:
- New Kubernetes cluster provisioned
- Backup files available
- DNS and networking configured

**Steps**:
```bash
# 1. Extract backup
BACKUP_FILE="/backups/full-system-20240119_143000.tar.gz"
tar -xzf $BACKUP_FILE
BACKUP_DIR=$(basename $BACKUP_FILE .tar.gz)

# 2. Restore Kubernetes resources
kubectl apply -f ${BACKUP_DIR}/k8s-resources.yaml

# 3. Wait for pods to be ready
kubectl wait --for=condition=ready pod --all --timeout=600s

# 4. Restore databases
services=("auth" "project" "risk" "model" "policy" "evaluation" "notification" "reporting")
for service in "${services[@]}"; do
  echo "Restoring ${service} database..."
  
  # Wait for database pod to be ready
  kubectl wait --for=condition=ready pod -l app.kubernetes.io/name=postgresql,app.kubernetes.io/instance=postgresql-${service} --timeout=300s
  
  # Create database
  kubectl exec postgresql-${service}-0 -n verifywise-prod -- psql -U postgres -c "CREATE DATABASE ${service}_db;"
  
  # Restore data
  kubectl exec -i postgresql-${service}-0 -n verifywise-prod -- psql -U postgres ${service}_db < ${BACKUP_DIR}/${service}_db.sql
done

# 5. Restore monitoring data
kubectl cp ${BACKUP_DIR}/prometheus-data.tar.gz verifywise-monitoring/prometheus-0:/tmp/
kubectl exec -n verifywise-monitoring prometheus-0 -- tar -xzf /tmp/prometheus-data.tar.gz -C /

# 6. Restart all services
kubectl rollout restart deployment --all -n verifywise-prod
```

**Verification**:
```bash
# Check all pods are running
kubectl get pods --all-namespaces | grep -v Running

# Test database connectivity
for service in auth project risk model policy evaluation notification reporting; do
  kubectl exec postgresql-${service}-0 -n verifywise-prod -- psql -U postgres ${service}_db -c "SELECT 1;"
done

# Test service endpoints
curl http://api-gateway/api/auth/health
curl http://api-gateway/api/projects/health
```

## Security Operations

### Runbook 13: Certificate Renewal

**Purpose**: Renew TLS certificates before they expire.

**Prerequisites**:
- kubectl access to the cluster
- Certificate authority access
- New certificates prepared

**Steps**:
```bash
# 1. Check current certificate expiration
kubectl get secret tls-secret -n verifywise-prod -o jsonpath='{.data.tls\.crt}' | base64 -d | openssl x509 -noout -dates

# 2. Backup current certificate
kubectl get secret tls-secret -n verifywise-prod -o yaml > tls-secret-backup.yaml

# 3. Create new certificate secret
kubectl create secret tls tls-secret-new \
  --cert=new-cert.pem \
  --key=new-key.pem \
  -n verifywise-prod

# 4. Update ingress to use new certificate
kubectl patch ingress api-gateway-ingress \
  -p '{"spec":{"tls":[{"secretName":"tls-secret-new","hosts":["api.verifywise.com"]}]}}' \
  -n verifywise-prod

# 5. Delete old certificate
kubectl delete secret tls-secret -n verifywise-prod

# 6. Rename new certificate
kubectl patch secret tls-secret-new \
  -p '{"metadata":{"name":"tls-secret"}}' \
  -n verifywise-prod
```

**Verification**:
```bash
# Test HTTPS endpoint
curl -I https://api.verifywise.com/api/auth/health

# Check certificate details
echo | openssl s_client -connect api.verifywise.com:443 2>/dev/null | openssl x509 -noout -dates
```

**Rollback**:
```bash
# Restore previous certificate
kubectl apply -f tls-secret-backup.yaml
```

### Runbook 14: Security Patch Deployment

**Purpose**: Deploy security patches to all services in a coordinated manner.

**Prerequisites**:
- Security patches tested in staging
- Maintenance window scheduled
- Rollback plan prepared

**Steps**:
```bash
# 1. Create maintenance announcement
kubectl apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: maintenance-notice
  namespace: verifywise-prod
data:
  message: "System maintenance in progress. Some services may be temporarily unavailable."
  start_time: "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
EOF

# 2. Scale down non-critical services
kubectl scale deployment notification-service --replicas=0 -n verifywise-prod
kubectl scale deployment reporting-service --replicas=0 -n verifywise-prod

# 3. Update critical services one by one
critical_services=("auth-service" "project-service" "risk-service" "model-service")
for service in "${critical_services[@]}"; do
  echo "Updating ${service}..."
  
  # Update image
  kubectl set image deployment/${service} ${service}=verifywise/${service}:patched -n verifywise-prod
  
  # Wait for rollout
  kubectl rollout status deployment/${service} -n verifywise-prod
  
  # Verify health
  kubectl exec -it $(kubectl get pods -l app=${service} -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- curl -f http://localhost:3000/health
  
  if [ $? -ne 0 ]; then
    echo "Health check failed for ${service}, rolling back..."
    kubectl rollout undo deployment/${service} -n verifywise-prod
    exit 1
  fi
done

# 4. Scale up non-critical services
kubectl scale deployment notification-service --replicas=2 -n verifywise-prod
kubectl scale deployment reporting-service --replicas=2 -n verifywise-prod

# 5. Remove maintenance notice
kubectl delete configmap maintenance-notice -n verifywise-prod
```

**Verification**:
```bash
# Check all services are running latest images
kubectl get deployments -n verifywise-prod -o wide

# Run security scan
./scripts/security-scan.sh

# Test all endpoints
./scripts/smoke-tests.sh
```

## Monitoring Operations

### Runbook 15: Add New Service Monitoring

**Purpose**: Configure monitoring for a newly deployed service.

**Prerequisites**:
- Service exposes /metrics endpoint
- Prometheus configuration access
- Grafana dashboard access

**Steps**:
```bash
# 1. Verify service metrics endpoint
kubectl exec -it $(kubectl get pods -l app=new-service -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- curl http://localhost:3000/metrics

# 2. Add Prometheus scrape configuration
kubectl patch configmap prometheus-config -n verifywise-monitoring --type merge -p '
{
  "data": {
    "prometheus.yml": "global:\n  scrape_interval: 15s\nscrape_configs:\n- job_name: new-service\n  kubernetes_sd_configs:\n  - role: pod\n  relabel_configs:\n  - source_labels: [__meta_kubernetes_pod_label_app]\n    action: keep\n    regex: new-service"
  }
}'

# 3. Reload Prometheus configuration
kubectl exec -n verifywise-monitoring prometheus-0 -- kill -HUP 1

# 4. Create Grafana dashboard
cat <<EOF > new-service-dashboard.json
{
  "dashboard": {
    "title": "New Service Metrics",
    "panels": [
      {
        "title": "Request Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total{job=\"new-service\"}[5m])",
            "legendFormat": "{{method}} {{status}}"
          }
        ]
      }
    ]
  }
}
EOF

# 5. Import dashboard to Grafana
curl -X POST \
  -H "Content-Type: application/json" \
  -d @new-service-dashboard.json \
  http://admin:admin@grafana:3000/api/dashboards/db
```

**Verification**:
```bash
# Check Prometheus targets
curl http://prometheus:9090/api/v1/targets | jq '.data.activeTargets[] | select(.labels.job=="new-service")'

# Verify metrics are being collected
curl "http://prometheus:9090/api/v1/query?query=up{job=\"new-service\"}"

# Check Grafana dashboard
curl http://admin:admin@grafana:3000/api/dashboards/uid/new-service
```

### Runbook 16: Alert Rule Management

**Purpose**: Add, modify, or remove alert rules for monitoring.

**Prerequisites**:
- Prometheus configuration access
- Understanding of PromQL
- Alert notification channels configured

**Steps**:
```bash
# 1. Backup current alert rules
kubectl get configmap alert-rules -n verifywise-monitoring -o yaml > alert-rules-backup.yaml

# 2. Add new alert rule
kubectl patch configmap alert-rules -n verifywise-monitoring --type merge -p '
{
  "data": {
    "new-service.yml": "groups:\n- name: new-service.rules\n  rules:\n  - alert: NewServiceDown\n    expr: up{job=\"new-service\"} == 0\n    for: 1m\n    labels:\n      severity: critical\n    annotations:\n      summary: New service is down\n      description: New service has been down for more than 1 minute"
  }
}'

# 3. Reload Prometheus configuration
kubectl exec -n verifywise-monitoring prometheus-0 -- kill -HUP 1

# 4. Verify alert rule is loaded
curl http://prometheus:9090/api/v1/rules | jq '.data.groups[] | select(.name=="new-service.rules")'

# 5. Test alert (optional - trigger condition)
kubectl scale deployment new-service --replicas=0 -n verifywise-prod

# 6. Check alert is firing
curl http://prometheus:9090/api/v1/alerts | jq '.data.alerts[] | select(.labels.alertname=="NewServiceDown")'

# 7. Restore service
kubectl scale deployment new-service --replicas=2 -n verifywise-prod
```

**Verification**:
```bash
# Check alert rule syntax
curl http://prometheus:9090/api/v1/rules | jq '.data.groups[].rules[] | select(.name=="NewServiceDown") | .health'

# Verify alert notifications
curl http://alertmanager:9093/api/v1/alerts
```

**Rollback**:
```bash
# Restore previous alert rules
kubectl apply -f alert-rules-backup.yaml

# Reload Prometheus
kubectl exec -n verifywise-monitoring prometheus-0 -- kill -HUP 1
```

## Incident Response

### Runbook 17: Service Outage Response

**Purpose**: Systematic response to a complete service outage.

**Prerequisites**:
- Incident response team notified
- Communication channels established
- Monitoring tools accessible

**Steps**:
```bash
# 1. Acknowledge incident
echo "INCIDENT: Service outage detected at $(date)"

# 2. Check service status
kubectl get pods -l app=auth-service -n verifywise-prod
kubectl get deployment auth-service -n verifywise-prod

# 3. Check recent events
kubectl get events --sort-by=.metadata.creationTimestamp -n verifywise-prod | tail -20

# 4. Check service logs
kubectl logs -l app=auth-service -n verifywise-prod --tail=100

# 5. Check dependencies
kubectl get pods -l app.kubernetes.io/name=postgresql -n verifywise-prod
kubectl get pods -l app.kubernetes.io/name=rabbitmq -n verifywise-infrastructure

# 6. Attempt immediate fixes
# Scale up if pods are missing
kubectl scale deployment auth-service --replicas=3 -n verifywise-prod

# Restart if pods are failing
kubectl rollout restart deployment/auth-service -n verifywise-prod

# 7. Monitor recovery
kubectl rollout status deployment/auth-service -n verifywise-prod

# 8. Verify service health
curl -f http://api-gateway/api/auth/health

# 9. Update incident status
echo "INCIDENT UPDATE: Service recovery attempted at $(date)"
```

**Verification**:
```bash
# Check all pods are healthy
kubectl get pods -l app=auth-service -n verifywise-prod

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/users/me

# Monitor error rates
kubectl logs -l app=auth-service -n verifywise-prod --tail=50 | grep -i error
```

**Escalation**:
```bash
# If service doesn't recover, escalate
echo "INCIDENT ESCALATION: Service not recovering, escalating to senior engineer"

# Gather diagnostic information
kubectl describe pods -l app=auth-service -n verifywise-prod > incident-diagnostics.txt
kubectl logs -l app=auth-service -n verifywise-prod --previous >> incident-diagnostics.txt
```

## Maintenance Operations

### Runbook 18: Scheduled Maintenance

**Purpose**: Perform scheduled maintenance with minimal service disruption.

**Prerequisites**:
- Maintenance window scheduled
- Users notified in advance
- Rollback plan prepared

**Steps**:
```bash
# 1. Enable maintenance mode
kubectl apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: maintenance-mode
  namespace: verifywise-prod
data:
  enabled: "true"
  message: "System maintenance in progress. Please try again in 30 minutes."
  start_time: "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
EOF

# 2. Scale down non-essential services
kubectl scale deployment notification-service --replicas=0 -n verifywise-prod
kubectl scale deployment reporting-service --replicas=0 -n verifywise-prod

# 3. Perform maintenance tasks
# Update configurations
kubectl apply -f updated-configs/

# Apply database migrations
./scripts/run-migrations.sh

# Update service images
kubectl set image deployment/auth-service auth-service=verifywise/auth-service:v2.1.0 -n verifywise-prod
kubectl rollout status deployment/auth-service -n verifywise-prod

# 4. Run post-maintenance tests
./scripts/post-maintenance-tests.sh

# 5. Scale up services
kubectl scale deployment notification-service --replicas=2 -n verifywise-prod
kubectl scale deployment reporting-service --replicas=2 -n verifywise-prod

# 6. Disable maintenance mode
kubectl delete configmap maintenance-mode -n verifywise-prod

# 7. Verify all services
./scripts/health-check-all.sh
```

**Verification**:
```bash
# Check all services are running
kubectl get deployments -n verifywise-prod

# Test critical functionality
./scripts/smoke-tests.sh

# Monitor for errors
kubectl logs -l tier=microservice -n verifywise-prod --tail=100 | grep -i error
```

### Runbook 19: Log Rotation and Cleanup

**Purpose**: Clean up old logs and rotate log files to manage disk space.

**Prerequisites**:
- kubectl access to the cluster
- Understanding of log retention policies
- Backup of important logs if needed

**Steps**:
```bash
# 1. Check current disk usage
kubectl exec -it $(kubectl get pods -l app=loki -n verifywise-monitoring -o jsonpath='{.items[0].metadata.name}') -- df -h

# 2. Identify old log files
kubectl exec -it $(kubectl get pods -l app=loki -n verifywise-monitoring -o jsonpath='{.items[0].metadata.name}') -- find /loki -name "*.log" -mtime +30

# 3. Archive old logs (optional)
kubectl exec -it $(kubectl get pods -l app=loki -n verifywise-monitoring -o jsonpath='{.items[0].metadata.name}') -- tar -czf /tmp/old-logs-$(date +%Y%m%d).tar.gz $(find /loki -name "*.log" -mtime +30)

# 4. Delete old log files
kubectl exec -it $(kubectl get pods -l app=loki -n verifywise-monitoring -o jsonpath='{.items[0].metadata.name}') -- find /loki -name "*.log" -mtime +30 -delete

# 5. Restart log aggregation service
kubectl rollout restart deployment/loki -n verifywise-monitoring

# 6. Verify log ingestion is working
kubectl logs -l app=loki -n verifywise-monitoring --tail=50
```

**Verification**:
```bash
# Check disk usage after cleanup
kubectl exec -it $(kubectl get pods -l app=loki -n verifywise-monitoring -o jsonpath='{.items[0].metadata.name}') -- df -h

# Verify logs are still being collected
curl http://loki:3100/loki/api/v1/query?query={service=\"auth-service\"} | jq '.data.result | length'
```

This comprehensive runbook provides detailed procedures for all common operational tasks in the VerifyWise microservices environment. Each runbook includes verification steps and rollback procedures to ensure safe operations.