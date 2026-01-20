# Production Deployment Quick Reference

## Task 79: Deploy to Production - Quick Commands

### 🚀 Full Incremental Deployment
```bash
cd verifywise-develop/kubernetes/production
./scripts/incremental-deploy.sh
```

### 📊 Deployment Status Check
```bash
./scripts/incremental-deploy.sh status
```

### 🔍 Validate Deployment
```bash
./scripts/validate-production-deployment.sh
```

### ⚡ Individual Service Commands

#### Deploy Single Service
```bash
./scripts/incremental-deploy.sh deploy auth-service
./scripts/incremental-deploy.sh deploy project-service
./scripts/incremental-deploy.sh deploy risk-service
```

#### Configure Traffic Split
```bash
./scripts/incremental-deploy.sh traffic auth-service 25    # 25% to microservice
./scripts/incremental-deploy.sh traffic auth-service 50    # 50% to microservice
./scripts/incremental-deploy.sh traffic auth-service 100   # 100% to microservice
```

#### Rollback Service
```bash
./scripts/incremental-deploy.sh rollback auth-service
```

### 🏗️ Infrastructure Commands

#### Deploy Infrastructure Only
```bash
./scripts/deploy-production.sh namespaces
./scripts/deploy-production.sh secrets
./scripts/deploy-production.sh databases
./scripts/deploy-production.sh infrastructure
./scripts/deploy-production.sh monitoring
```

#### Full Infrastructure Deployment
```bash
./scripts/deploy-production.sh
```

### 🔧 Validation Commands

#### Specific Validation Categories
```bash
./scripts/validate-production-deployment.sh infrastructure
./scripts/validate-production-deployment.sh services
./scripts/validate-production-deployment.sh monitoring
./scripts/validate-production-deployment.sh connectivity
./scripts/validate-production-deployment.sh security
./scripts/validate-production-deployment.sh performance
./scripts/validate-production-deployment.sh smoke
```

### 📈 Monitoring Commands

#### Check System Health
```bash
./scripts/incremental-deploy.sh health
```

#### View Service Logs
```bash
kubectl logs -n verifywise-prod deployment/auth-service -f
kubectl logs -n verifywise-prod deployment/project-service -f
```

#### Check Resource Usage
```bash
kubectl top pods -n verifywise-prod
kubectl top nodes
```

### 🚨 Emergency Commands

#### Quick Rollback All Services
```bash
for service in auth-service project-service risk-service model-service policy-service evaluation-service notification-service reporting-service; do
    ./scripts/incremental-deploy.sh rollback $service
done
```

#### Check All Service Health
```bash
kubectl get deployments -n verifywise-prod
kubectl get pods -n verifywise-prod
```

#### View Recent Events
```bash
kubectl get events -n verifywise-prod --sort-by='.lastTimestamp'
```

### 📊 Monitoring Access

#### Port Forward to Grafana
```bash
kubectl port-forward -n verifywise-monitoring svc/grafana 3000:3000
# Access: http://localhost:3000
```

#### Port Forward to Prometheus
```bash
kubectl port-forward -n verifywise-monitoring svc/prometheus 9090:9090
# Access: http://localhost:9090
```

#### Port Forward to Jaeger
```bash
kubectl port-forward -n verifywise-monitoring svc/jaeger 16686:16686
# Access: http://localhost:16686
```

### 🔐 Security Commands

#### Check RBAC
```bash
kubectl get clusterroles | grep verifywise
kubectl get clusterrolebindings | grep verifywise
```

#### Check Network Policies
```bash
kubectl get networkpolicies -n verifywise-prod
```

#### Check Secrets
```bash
kubectl get secrets -n verifywise-prod
```

### 📋 Service Status Overview

#### All Services Status
```bash
kubectl get deployments,services,pods -n verifywise-prod
```

#### Infrastructure Status
```bash
kubectl get deployments,services,pods -n verifywise-infra
```

#### Database Status
```bash
kubectl get all -n verifywise-data
```

#### Monitoring Status
```bash
kubectl get all -n verifywise-monitoring
```

### 🔄 Traffic Management

#### Current Traffic Distribution
```bash
# Check Kong configuration for traffic splits
kubectl get kongplugins -n verifywise-infra
```

#### Service Endpoints
```bash
kubectl get endpoints -n verifywise-prod
```

### 📝 Troubleshooting Commands

#### Describe Failed Pods
```bash
kubectl describe pods -n verifywise-prod | grep -A 10 -B 10 "Failed\|Error"
```

#### Check Resource Constraints
```bash
kubectl describe nodes | grep -A 5 "Allocated resources"
```

#### View Service Events
```bash
kubectl describe deployment auth-service -n verifywise-prod
```

### 🎯 Key Metrics to Monitor

#### Error Rates (Target: <5%)
```bash
# Check via Prometheus or service logs
kubectl logs -n verifywise-prod deployment/auth-service | grep -i error | tail -20
```

#### Response Times (Target: <2s)
```bash
# Check via Grafana dashboards or direct service calls
kubectl exec -n verifywise-prod deployment/auth-service -- curl -w "%{time_total}" http://localhost:3000/health
```

#### Resource Usage
```bash
kubectl top pods -n verifywise-prod --sort-by=cpu
kubectl top pods -n verifywise-prod --sort-by=memory
```

### 📞 Emergency Contacts

- **Operations Team**: ops@verifywise.ai
- **Security Team**: security@verifywise.ai
- **On-Call Engineer**: [Configure in production]

### 🚦 Deployment Phases

1. **Phase 1**: Infrastructure (2-4 hours)
2. **Phase 2**: Service Deployment (1-2 days)
3. **Phase 3**: Traffic Shifting (4-8 hours per service)
4. **Phase 4**: Validation (2-4 hours)

### ✅ Success Criteria Checklist

- [ ] All services deployed and healthy
- [ ] Error rates below 5%
- [ ] Latency below 2 seconds
- [ ] 100% traffic shifted to microservices
- [ ] Monitoring and alerting operational
- [ ] Rollback procedures tested

### 🔄 Rollback Criteria

- Error rate exceeds 5%
- Latency exceeds 2 seconds
- Service health checks fail
- Resource exhaustion detected
- User-reported issues increase

---

**Note**: Always run validation after any deployment changes and monitor metrics continuously during traffic shifting.