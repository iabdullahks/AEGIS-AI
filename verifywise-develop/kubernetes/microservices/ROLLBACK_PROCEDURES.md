# VerifyWise Microservices Rollback Procedures

## Table of Contents
- [Overview](#overview)
- [Rollback Strategy](#rollback-strategy)
- [Service Rollback Procedures](#service-rollback-procedures)
- [Database Rollback Procedures](#database-rollback-procedures)
- [Configuration Rollback](#configuration-rollback)
- [Infrastructure Rollback](#infrastructure-rollback)
- [Emergency Rollback](#emergency-rollback)
- [Rollback Verification](#rollback-verification)
- [Post-Rollback Actions](#post-rollback-actions)
- [Rollback Automation](#rollback-automation)

## Overview

This document provides comprehensive rollback procedures for the VerifyWise microservices architecture. Rollback procedures are critical for maintaining system stability and quickly recovering from failed deployments or configuration changes.

### Rollback Principles

1. **Safety First**: Always prioritize system stability over new features
2. **Speed**: Rollback should be faster than forward deployment
3. **Data Integrity**: Protect data during rollback operations
4. **Communication**: Keep stakeholders informed during rollback
5. **Documentation**: Record all rollback actions for post-incident analysis

### Rollback Types

| Type | Scope | Time to Execute | Risk Level |
|------|-------|----------------|------------|
| Service Rollback | Single service | 2-5 minutes | Low |
| Configuration Rollback | Service config | 1-3 minutes | Low |
| Database Rollback | Database schema/data | 10-30 minutes | High |
| Infrastructure Rollback | Cluster/networking | 15-60 minutes | High |
| Full System Rollback | Entire system | 30-120 minutes | Very High |

## Rollback Strategy

### Decision Matrix

Use this matrix to determine the appropriate rollback strategy:

| Issue Severity | Affected Services | Rollback Strategy |
|----------------|-------------------|-------------------|
| Critical | All | Emergency Full Rollback |
| High | Multiple | Coordinated Service Rollback |
| Medium | Single | Individual Service Rollback |
| Low | Configuration | Configuration Rollback |

### Rollback Triggers

Automatic rollback should be triggered when:
- Health checks fail for more than 5 minutes
- Error rate exceeds 5% for more than 2 minutes
- Response time increases by 300% for more than 3 minutes
- Critical alerts are fired

Manual rollback should be considered when:
- User reports indicate functionality issues
- Business metrics show significant degradation
- Security vulnerabilities are discovered
- Data corruption is detected

## Service Rollback Procedures

### Procedure 1: Single Service Rollback

**Purpose**: Rollback a single microservice to its previous version.

**Prerequisites**:
- kubectl access to the cluster
- Knowledge of previous working version
- Monitoring tools available

**Steps**:
```bash
# 1. Identify current deployment
kubectl get deployment auth-service -n verifywise-prod -o wide

# 2. Check rollout history
kubectl rollout history deployment/auth-service -n verifywise-prod

# 3. Rollback to previous version
kubectl rollout undo deployment/auth-service -n verifywise-prod

# 4. Monitor rollback progress
kubectl rollout status deployment/auth-service -n verifywise-prod

# 5. Verify rollback completion
kubectl get pods -l app=auth-service -n verifywise-prod
```

**Verification**:
```bash
# Check pod status
kubectl get pods -l app=auth-service -n verifywise-prod

# Test health endpoint
kubectl exec -it $(kubectl get pods -l app=auth-service -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- curl -f http://localhost:3000/health

# Check application logs
kubectl logs -l app=auth-service -n verifywise-prod --tail=50

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health
```

**Time Estimate**: 2-5 minutes

### Procedure 2: Multiple Service Rollback

**Purpose**: Rollback multiple related services in the correct order.

**Prerequisites**:
- Understanding of service dependencies
- Rollback order determined
- Communication plan activated

**Steps**:
```bash
# 1. Define rollback order (reverse of deployment order)
services=("reporting-service" "notification-service" "evaluation-service" "policy-service" "model-service" "risk-service" "project-service" "auth-service")

# 2. Rollback services in order
for service in "${services[@]}"; do
  echo "Rolling back ${service}..."
  
  # Rollback deployment
  kubectl rollout undo deployment/${service} -n verifywise-prod
  
  # Wait for rollback to complete
  kubectl rollout status deployment/${service} -n verifywise-prod
  
  # Quick health check
  kubectl exec -it $(kubectl get pods -l app=${service} -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- curl -f http://localhost:3000/health
  
  if [ $? -ne 0 ]; then
    echo "Health check failed for ${service}, stopping rollback"
    exit 1
  fi
  
  echo "${service} rollback completed"
  sleep 10
done

echo "All services rolled back successfully"
```

**Verification**:
```bash
# Check all service deployments
kubectl get deployments -n verifywise-prod

# Run comprehensive health check
./scripts/health-check-all.sh

# Test critical user workflows
./scripts/smoke-tests.sh
```

**Time Estimate**: 10-20 minutes

### Procedure 3: Blue-Green Rollback

**Purpose**: Rollback a blue-green deployment by switching traffic back to the previous version.

**Prerequisites**:
- Blue-green deployment in progress
- Previous version still running
- Load balancer or service mesh configured

**Steps**:
```bash
# 1. Identify current and previous colors
CURRENT_COLOR=$(kubectl get service auth-service -o jsonpath='{.spec.selector.color}' -n verifywise-prod)
PREVIOUS_COLOR="blue"
if [ "$CURRENT_COLOR" = "blue" ]; then
  PREVIOUS_COLOR="green"
fi

echo "Current: $CURRENT_COLOR, Rolling back to: $PREVIOUS_COLOR"

# 2. Verify previous version is still running
kubectl get pods -l app=auth-service,color=$PREVIOUS_COLOR -n verifywise-prod

# 3. Switch traffic back to previous version
kubectl patch service auth-service \
  -p '{"spec":{"selector":{"color":"'${PREVIOUS_COLOR}'"}}}' \
  -n verifywise-prod

# 4. Verify traffic switch
kubectl get service auth-service -o yaml -n verifywise-prod | grep -A 3 selector

# 5. Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health

# 6. Clean up failed deployment
kubectl delete deployment -l app=auth-service,color=$CURRENT_COLOR -n verifywise-prod
```

**Verification**:
```bash
# Check service selector
kubectl get service auth-service -o jsonpath='{.spec.selector}' -n verifywise-prod

# Test endpoints
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/users/me

# Monitor error rates
kubectl logs -l app=auth-service,color=$PREVIOUS_COLOR -n verifywise-prod --tail=100
```

**Time Estimate**: 1-3 minutes

### Procedure 4: Canary Rollback

**Purpose**: Rollback a canary deployment by removing canary instances and routing.

**Prerequisites**:
- Canary deployment in progress
- Traffic splitting configured
- Monitoring showing issues

**Steps**:
```bash
# 1. Remove traffic from canary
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
      weight: 100
EOF

# 2. Verify traffic routing
kubectl get virtualservice auth-service-vs -n verifywise-prod -o yaml

# 3. Delete canary deployment
kubectl delete deployment auth-service-canary -n verifywise-prod

# 4. Remove canary destination rule
kubectl delete destinationrule auth-service-dr -n verifywise-prod

# 5. Verify cleanup
kubectl get deployments -l version=canary -n verifywise-prod
```

**Verification**:
```bash
# Check no canary deployments exist
kubectl get deployments -l version=canary -n verifywise-prod

# Verify all traffic goes to stable version
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health

# Monitor stable version performance
kubectl logs -l app=auth-service,version=stable -n verifywise-prod --tail=50
```

**Time Estimate**: 2-5 minutes

## Database Rollback Procedures

### Procedure 5: Database Schema Rollback

**Purpose**: Rollback database schema changes that are causing issues.

**Prerequisites**:
- Database backup available
- Migration rollback scripts prepared
- Service downtime acceptable

**Steps**:
```bash
# 1. Scale down affected service
kubectl scale deployment auth-service --replicas=0 -n verifywise-prod

# 2. Verify service is stopped
kubectl get pods -l app=auth-service -n verifywise-prod

# 3. Connect to database
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db

# 4. Check current schema version
SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1;

# 5. Run rollback migration
\i /tmp/migrations/rollback_001_add_user_preferences.sql

# 6. Verify schema rollback
\d users

# 7. Exit database
\q

# 8. Scale service back up
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod

# 9. Wait for service to be ready
kubectl wait --for=condition=available deployment/auth-service --timeout=300s -n verifywise-prod
```

**Verification**:
```bash
# Check database schema
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "\d users"

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/users/me

# Check application logs for database errors
kubectl logs -l app=auth-service -n verifywise-prod --tail=100 | grep -i database
```

**Time Estimate**: 10-20 minutes

### Procedure 6: Database Data Rollback

**Purpose**: Restore database to a previous state using backup.

**Prerequisites**:
- Recent database backup available
- Service downtime acceptable
- **WARNING**: This will lose recent data

**Steps**:
```bash
# 1. Create current backup (for safety)
kubectl exec postgresql-auth-0 -n verifywise-prod -- pg_dump -U postgres auth_db > /backups/emergency-backup-$(date +%Y%m%d_%H%M%S).sql

# 2. Scale down service
kubectl scale deployment auth-service --replicas=0 -n verifywise-prod

# 3. Drop current database
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres -c "DROP DATABASE auth_db;"

# 4. Create new database
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres -c "CREATE DATABASE auth_db;"

# 5. Restore from backup
BACKUP_FILE="/backups/auth_db_backup_20240119_120000.sql"
kubectl exec -i postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db < $BACKUP_FILE

# 6. Verify data restoration
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "SELECT COUNT(*) FROM users;"

# 7. Scale service back up
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod
```

**Verification**:
```bash
# Check data integrity
kubectl exec -it postgresql-auth-0 -n verifywise-prod -- psql -U postgres auth_db -c "SELECT COUNT(*) FROM users;"

# Test service functionality
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/users/me

# Verify user can login
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password"}' \
  http://api-gateway/api/auth/login
```

**Time Estimate**: 15-30 minutes

## Configuration Rollback

### Procedure 7: ConfigMap Rollback

**Purpose**: Rollback configuration changes that are causing service issues.

**Prerequisites**:
- Previous configuration backup available
- Understanding of configuration dependencies

**Steps**:
```bash
# 1. Backup current configuration
kubectl get configmap auth-service-config -n verifywise-prod -o yaml > current-config-backup.yaml

# 2. Restore previous configuration
kubectl apply -f previous-config-backup.yaml

# 3. Restart service to pick up new configuration
kubectl rollout restart deployment/auth-service -n verifywise-prod

# 4. Monitor restart
kubectl rollout status deployment/auth-service -n verifywise-prod

# 5. Verify configuration is loaded
kubectl exec -it $(kubectl get pods -l app=auth-service -n verifywise-prod -o jsonpath='{.items[0].metadata.name}') -- env | grep CONFIG
```

**Verification**:
```bash
# Check configuration values
kubectl get configmap auth-service-config -n verifywise-prod -o yaml

# Test service with old configuration
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health

# Check logs for configuration loading
kubectl logs -l app=auth-service -n verifywise-prod --tail=100 | grep -i config
```

**Time Estimate**: 2-5 minutes

### Procedure 8: Secret Rollback

**Purpose**: Rollback secret changes (API keys, passwords, certificates).

**Prerequisites**:
- Previous secret backup available
- Understanding of secret usage

**Steps**:
```bash
# 1. Backup current secret
kubectl get secret auth-service-secrets -n verifywise-prod -o yaml > current-secrets-backup.yaml

# 2. Restore previous secret
kubectl apply -f previous-secrets-backup.yaml

# 3. Restart service to pick up new secrets
kubectl rollout restart deployment/auth-service -n verifywise-prod

# 4. Monitor restart
kubectl rollout status deployment/auth-service -n verifywise-prod

# 5. Test functionality with restored secrets
curl -H "Authorization: Bearer $TOKEN" http://api-gateway/api/auth/health
```

**Verification**:
```bash
# Verify secret exists
kubectl get secret auth-service-secrets -n verifywise-prod

# Test functionality requiring secrets
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password"}' \
  http://api-gateway/api/auth/login

# Check logs for authentication errors
kubectl logs -l app=auth-service -n verifywise-prod --tail=100 | grep -i auth
```

**Time Estimate**: 3-7 minutes

## Infrastructure Rollback

### Procedure 9: API Gateway Rollback

**Purpose**: Rollback API Gateway configuration changes.

**Prerequisites**:
- Previous gateway configuration backup
- Understanding of routing rules

**Steps**:
```bash
# 1. Backup current gateway configuration
kubectl get configmap kong-config -n verifywise-infrastructure -o yaml > current-gateway-config.yaml

# 2. Restore previous configuration
kubectl apply -f previous-gateway-config.yaml

# 3. Restart API Gateway
kubectl rollout restart deployment/kong -n verifywise-infrastructure

# 4. Wait for gateway to be ready
kubectl wait --for=condition=available deployment/kong --timeout=300s -n verifywise-infrastructure

# 5. Test routing
curl -I http://api-gateway/api/auth/health
```

**Verification**:
```bash
# Test all service routes
services=("auth" "projects" "risks" "models" "policies" "evaluations" "notifications" "reports")
for service in "${services[@]}"; do
  echo "Testing ${service} route..."
  curl -I http://api-gateway/api/${service}/health
done

# Check gateway logs
kubectl logs -l app=kong -n verifywise-infrastructure --tail=50
```

**Time Estimate**: 5-10 minutes

### Procedure 10: Service Registry Rollback

**Purpose**: Rollback service registry configuration or data.

**Prerequisites**:
- Consul backup available
- Understanding of service registration

**Steps**:
```bash
# 1. Stop all services to prevent registration conflicts
kubectl scale deployment --all --replicas=0 -n verifywise-prod

# 2. Backup current Consul data
kubectl exec consul-0 -n verifywise-infrastructure -- consul snapshot save /tmp/current-backup.snap

# 3. Restore from previous backup
kubectl cp previous-consul-backup.snap verifywise-infrastructure/consul-0:/tmp/
kubectl exec consul-0 -n verifywise-infrastructure -- consul snapshot restore /tmp/previous-consul-backup.snap

# 4. Restart Consul cluster
kubectl rollout restart statefulset/consul -n verifywise-infrastructure

# 5. Wait for Consul to be ready
kubectl wait --for=condition=ready pod -l app=consul --timeout=300s -n verifywise-infrastructure

# 6. Scale services back up
kubectl scale deployment --all --replicas=2 -n verifywise-prod
```

**Verification**:
```bash
# Check Consul cluster status
kubectl exec consul-0 -n verifywise-infrastructure -- consul members

# Verify service registration
kubectl exec consul-0 -n verifywise-infrastructure -- consul catalog services

# Test service discovery
kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup auth-service.service.consul
```

**Time Estimate**: 15-25 minutes

## Emergency Rollback

### Procedure 11: Emergency Full System Rollback

**Purpose**: Complete system rollback in case of critical failure.

**Prerequisites**:
- Full system backup available
- Incident commander assigned
- Communication plan activated

**Steps**:
```bash
# 1. Declare emergency rollback
echo "EMERGENCY ROLLBACK INITIATED at $(date)" | tee -a /var/log/emergency-rollback.log

# 2. Stop all traffic to the system
kubectl patch service api-gateway -p '{"spec":{"selector":{"app":"maintenance"}}}' -n verifywise-infrastructure

# 3. Scale down all services
kubectl scale deployment --all --replicas=0 -n verifywise-prod

# 4. Restore infrastructure services
kubectl apply -f /backups/infrastructure-backup/

# 5. Wait for infrastructure to be ready
kubectl wait --for=condition=ready pod -l tier=infrastructure --timeout=600s

# 6. Restore service configurations
kubectl apply -f /backups/service-configs-backup/

# 7. Restore databases from backup
services=("auth" "project" "risk" "model" "policy" "evaluation" "notification" "reporting")
for service in "${services[@]}"; do
  echo "Restoring ${service} database..."
  kubectl exec -i postgresql-${service}-0 -n verifywise-prod -- psql -U postgres ${service}_db < /backups/databases/${service}_db_backup.sql
done

# 8. Scale up services in dependency order
dependency_order=("auth-service" "project-service" "risk-service" "model-service" "policy-service" "evaluation-service" "notification-service" "reporting-service")
for service in "${dependency_order[@]}"; do
  echo "Starting ${service}..."
  kubectl scale deployment ${service} --replicas=2 -n verifywise-prod
  kubectl wait --for=condition=available deployment/${service} --timeout=300s -n verifywise-prod
  sleep 30
done

# 9. Restore traffic
kubectl patch service api-gateway -p '{"spec":{"selector":{"app":"kong"}}}' -n verifywise-infrastructure

# 10. Run full system verification
./scripts/full-system-test.sh
```

**Verification**:
```bash
# Check all services are running
kubectl get deployments -n verifywise-prod

# Test critical user workflows
./scripts/critical-path-tests.sh

# Monitor system health
./scripts/health-check-all.sh

# Check error rates
curl http://prometheus:9090/api/v1/query?query=rate(http_requests_total{status=~"5.."}[5m])
```

**Time Estimate**: 30-120 minutes

## Rollback Verification

### Verification Checklist

After any rollback, complete this verification checklist:

#### Service Health
- [ ] All pods are running and ready
- [ ] Health endpoints return 200 OK
- [ ] No error logs in recent entries
- [ ] Resource usage is normal

#### Functionality Testing
- [ ] User authentication works
- [ ] Core business workflows function
- [ ] API endpoints respond correctly
- [ ] Database queries execute successfully

#### Performance Verification
- [ ] Response times are within normal range
- [ ] Error rates are below threshold
- [ ] Throughput matches expected levels
- [ ] Resource utilization is stable

#### Integration Testing
- [ ] Service-to-service communication works
- [ ] Event bus message flow is normal
- [ ] External integrations function
- [ ] Monitoring and alerting operational

### Automated Verification Script

```bash
#!/bin/bash
# rollback-verification.sh

ENVIRONMENT=${1:-prod}
NAMESPACE="verifywise-${ENVIRONMENT}"

echo "=== Rollback Verification Started ==="

# Check pod status
echo "Checking pod status..."
failed_pods=$(kubectl get pods -n ${NAMESPACE} --field-selector=status.phase!=Running --no-headers | wc -l)
if [ $failed_pods -gt 0 ]; then
  echo "❌ $failed_pods pods are not running"
  kubectl get pods -n ${NAMESPACE} --field-selector=status.phase!=Running
  exit 1
else
  echo "✅ All pods are running"
fi

# Test health endpoints
echo "Testing health endpoints..."
services=("auth-service" "project-service" "risk-service" "model-service" "policy-service" "evaluation-service" "notification-service" "reporting-service")
for service in "${services[@]}"; do
  pod=$(kubectl get pods -l app=${service} -n ${NAMESPACE} -o jsonpath='{.items[0].metadata.name}')
  if kubectl exec ${pod} -n ${NAMESPACE} -- curl -f http://localhost:3000/health &> /dev/null; then
    echo "✅ ${service} health check passed"
  else
    echo "❌ ${service} health check failed"
    exit 1
  fi
done

# Test critical workflows
echo "Testing critical workflows..."
if ./scripts/smoke-tests.sh; then
  echo "✅ Smoke tests passed"
else
  echo "❌ Smoke tests failed"
  exit 1
fi

# Check error rates
echo "Checking error rates..."
error_rate=$(curl -s "http://prometheus:9090/api/v1/query?query=rate(http_requests_total{status=~\"5..\"}[5m])" | jq -r '.data.result[0].value[1] // "0"')
if (( $(echo "$error_rate < 0.01" | bc -l) )); then
  echo "✅ Error rate is acceptable: $error_rate"
else
  echo "❌ Error rate is too high: $error_rate"
  exit 1
fi

echo "=== Rollback Verification Completed Successfully ==="
```

## Post-Rollback Actions

### Immediate Actions (0-30 minutes)

1. **Verify System Stability**
   - Monitor all services for 30 minutes
   - Check error rates and performance metrics
   - Ensure no cascading failures

2. **Communicate Status**
   - Update incident status
   - Notify stakeholders of rollback completion
   - Provide ETA for permanent fix

3. **Document Rollback**
   - Record rollback actions taken
   - Note any issues encountered
   - Update incident timeline

### Short-term Actions (30 minutes - 4 hours)

1. **Root Cause Analysis**
   - Investigate what caused the need for rollback
   - Identify contributing factors
   - Document findings

2. **Plan Forward Fix**
   - Develop plan to address root cause
   - Test fix in staging environment
   - Schedule deployment of permanent fix

3. **Review Rollback Process**
   - Identify any rollback process improvements
   - Update documentation if needed
   - Share lessons learned with team

### Long-term Actions (4+ hours)

1. **Implement Permanent Fix**
   - Deploy tested fix to production
   - Monitor for successful resolution
   - Verify no regression

2. **Process Improvements**
   - Update deployment procedures
   - Enhance testing processes
   - Improve monitoring and alerting

3. **Post-Incident Review**
   - Conduct blameless post-mortem
   - Identify systemic improvements
   - Update runbooks and procedures

## Rollback Automation

### Automated Rollback Triggers

```yaml
# prometheus-alert-rules.yml
groups:
  - name: rollback.rules
    rules:
      - alert: AutoRollbackTrigger
        expr: |
          (
            rate(http_requests_total{status=~"5.."}[2m]) > 0.05
          ) or (
            histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[2m])) > 2
          ) or (
            up == 0
          )
        for: 2m
        labels:
          severity: critical
          action: auto-rollback
        annotations:
          summary: "Automatic rollback triggered"
          description: "Service {{ $labels.service }} metrics indicate failure, triggering automatic rollback"
```

### Rollback Automation Script

```bash
#!/bin/bash
# auto-rollback.sh

SERVICE=$1
NAMESPACE=${2:-verifywise-prod}

echo "Auto-rollback triggered for ${SERVICE} at $(date)"

# Check if rollback is safe
if kubectl rollout history deployment/${SERVICE} -n ${NAMESPACE} | grep -q "REVISION"; then
  echo "Rollback history available, proceeding with rollback"
  
  # Perform rollback
  kubectl rollout undo deployment/${SERVICE} -n ${NAMESPACE}
  
  # Wait for rollback to complete
  kubectl rollout status deployment/${SERVICE} -n ${NAMESPACE} --timeout=300s
  
  # Verify rollback success
  if kubectl get pods -l app=${SERVICE} -n ${NAMESPACE} | grep -q Running; then
    echo "Auto-rollback completed successfully for ${SERVICE}"
    
    # Send notification
    curl -X POST -H 'Content-type: application/json' \
      --data '{"text":"Auto-rollback completed for '${SERVICE}'"}' \
      $SLACK_WEBHOOK_URL
  else
    echo "Auto-rollback failed for ${SERVICE}"
    exit 1
  fi
else
  echo "No rollback history available for ${SERVICE}"
  exit 1
fi
```

### Rollback Decision Matrix Automation

```python
#!/usr/bin/env python3
# rollback-decision.py

import requests
import json
import subprocess
import sys

def get_metrics(service):
    """Get current metrics for a service"""
    prometheus_url = "http://prometheus:9090/api/v1/query"
    
    # Error rate
    error_rate_query = f'rate(http_requests_total{{service="{service}",status=~"5.."}}[5m])'
    error_rate = requests.get(prometheus_url, params={'query': error_rate_query}).json()
    
    # Response time
    response_time_query = f'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket{{service="{service}"}}[5m]))'
    response_time = requests.get(prometheus_url, params={'query': response_time_query}).json()
    
    # Availability
    availability_query = f'up{{service="{service}"}}'
    availability = requests.get(prometheus_url, params={'query': availability_query}).json()
    
    return {
        'error_rate': float(error_rate['data']['result'][0]['value'][1]) if error_rate['data']['result'] else 0,
        'response_time': float(response_time['data']['result'][0]['value'][1]) if response_time['data']['result'] else 0,
        'availability': float(availability['data']['result'][0]['value'][1]) if availability['data']['result'] else 0
    }

def should_rollback(metrics):
    """Determine if rollback is needed based on metrics"""
    if metrics['availability'] == 0:
        return True, "Service is down"
    
    if metrics['error_rate'] > 0.05:
        return True, f"Error rate too high: {metrics['error_rate']:.3f}"
    
    if metrics['response_time'] > 2.0:
        return True, f"Response time too high: {metrics['response_time']:.3f}s"
    
    return False, "Metrics within acceptable range"

def perform_rollback(service):
    """Perform the actual rollback"""
    try:
        subprocess.run(['kubectl', 'rollout', 'undo', f'deployment/{service}', '-n', 'verifywise-prod'], check=True)
        subprocess.run(['kubectl', 'rollout', 'status', f'deployment/{service}', '-n', 'verifywise-prod'], check=True)
        return True
    except subprocess.CalledProcessError:
        return False

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: rollback-decision.py <service-name>")
        sys.exit(1)
    
    service = sys.argv[1]
    
    # Get current metrics
    metrics = get_metrics(service)
    
    # Decide if rollback is needed
    should_rollback_flag, reason = should_rollback(metrics)
    
    if should_rollback_flag:
        print(f"Rollback needed for {service}: {reason}")
        
        # Perform rollback
        if perform_rollback(service):
            print(f"Rollback completed successfully for {service}")
        else:
            print(f"Rollback failed for {service}")
            sys.exit(1)
    else:
        print(f"No rollback needed for {service}: {reason}")
```

This comprehensive rollback procedures document provides detailed instructions for handling various rollback scenarios in the VerifyWise microservices architecture, from simple service rollbacks to emergency full-system recovery procedures.