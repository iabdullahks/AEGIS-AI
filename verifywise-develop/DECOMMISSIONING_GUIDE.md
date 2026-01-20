# Monolithic Backend Decommissioning Guide

This guide provides step-by-step instructions for decommissioning the monolithic backend after successful migration to microservices architecture.

## Overview

The decommissioning process involves:
1. Verifying all microservices are healthy and traffic is routed correctly
2. Removing feature flags from the API Gateway
3. Stopping the monolithic backend
4. Archiving the monolithic codebase
5. Updating documentation

## Prerequisites

Before starting the decommissioning process, ensure:

- ✅ All 8 microservices are deployed and healthy
- ✅ API Gateway is routing traffic to microservices
- ✅ Data migration is complete for all services
- ✅ End-to-end testing has been performed
- ✅ Monitoring and alerting are functional
- ✅ Rollback plan is prepared and tested

## Step 1: Verify Migration Readiness

Run the migration readiness verification script:

```bash
./scripts/verify-migration-readiness.sh
```

This script will:
- Check all microservices are running and healthy
- Verify API endpoints are routing correctly
- Test database connectivity
- Check infrastructure services (event bus, service registry)
- Generate a readiness report

**Do not proceed unless all checks pass.**

## Step 2: Decommission Monolithic Backend

Once verification passes, run the decommissioning script:

```bash
./scripts/decommission-monolith.sh
```

### What the Script Does

1. **Verification Phase**:
   - Checks Kubernetes cluster connectivity
   - Verifies all microservices are healthy
   - Tests API routing to ensure traffic goes to microservices
   - Confirms feature flags are configured correctly

2. **Decommissioning Phase** (requires confirmation):
   - Removes feature flags from API Gateway configuration
   - Restarts API Gateway with new configuration
   - Scales down monolithic backend to 0 replicas
   - Waits for all monolithic backend pods to terminate

3. **Archival Phase**:
   - Creates timestamped backup directory
   - Archives complete monolithic codebase
   - Backs up API Gateway configuration
   - Creates comprehensive documentation

4. **Final Verification**:
   - Tests critical endpoints to ensure system is working
   - Confirms monolithic backend is completely stopped
   - Validates the migration is complete

### PowerShell Alternative

For Windows environments, use the PowerShell version:

```powershell
.\scripts\decommission-monolith.ps1
```

## Step 3: Update Documentation

After successful decommissioning, update the architecture documentation:

```bash
./scripts/update-architecture-docs.sh
```

This will update:
- Architecture documentation with microservices diagrams
- Deployment guides for the new architecture
- API reference documentation

## Backup and Archive

The decommissioning process creates a comprehensive backup in a timestamped directory:

```
monolith-backup-YYYYMMDD-HHMMSS/
├── monolith-codebase-YYYYMMDD-HHMMSS.tar.gz  # Complete codebase archive
├── api-gateway-config-backup.yaml            # Original API Gateway config
├── migration-completion-report.md            # Detailed migration report
├── decommission-log.txt                      # Process execution log
└── README.md                                 # Archive documentation
```

## Rollback Procedure

If issues arise after decommissioning, you can rollback:

1. **Restore API Gateway Configuration**:
   ```bash
   kubectl apply -f monolith-backup-*/api-gateway-config-backup.yaml
   ```

2. **Extract and Redeploy Monolithic Backend**:
   ```bash
   cd monolith-backup-*
   tar -xzf monolith-codebase-*.tar.gz
   # Redeploy using original deployment manifests
   ```

3. **Scale Up Monolithic Backend**:
   ```bash
   kubectl scale deployment backend-service --replicas=3 -n verifywise-dev
   ```

4. **Scale Down Microservices** (if needed):
   ```bash
   kubectl scale deployment auth-service --replicas=0 -n verifywise-dev
   # Repeat for other services as needed
   ```

## Post-Decommissioning Monitoring

After decommissioning, monitor the system closely:

### Key Metrics to Watch

1. **Error Rates**: Monitor 4xx and 5xx error rates
2. **Response Times**: Watch for latency increases
3. **Throughput**: Ensure request volume is handled properly
4. **Resource Usage**: Monitor CPU, memory, and disk usage
5. **Event Bus**: Monitor message queue depths and processing times

### Monitoring Dashboards

Access monitoring dashboards:

```bash
# Grafana (system metrics and dashboards)
kubectl port-forward service/grafana 3000:3000 -n verifywise-dev

# Prometheus (raw metrics and alerting)
kubectl port-forward service/prometheus 9090:9090 -n verifywise-dev

# Jaeger (distributed tracing)
kubectl port-forward service/jaeger 16686:16686 -n verifywise-dev
```

### Alert Thresholds

Set up alerts for:
- Error rate > 1%
- Response time > 2 seconds (95th percentile)
- Service availability < 99.9%
- Event bus message backlog > 1000
- Database connection pool exhaustion

## Troubleshooting

### Common Issues After Decommissioning

1. **Service Discovery Issues**:
   ```bash
   kubectl logs deployment/consul -n verifywise-dev
   kubectl exec -it deployment/consul -n verifywise-dev -- consul members
   ```

2. **Database Connection Problems**:
   ```bash
   kubectl logs deployment/service-name -n verifywise-dev | grep -i database
   ```

3. **Event Bus Issues**:
   ```bash
   kubectl logs deployment/rabbitmq -n verifywise-dev
   kubectl port-forward service/rabbitmq 15672:15672 -n verifywise-dev
   # Visit http://localhost:15672 (guest/guest)
   ```

4. **API Gateway Routing Issues**:
   ```bash
   kubectl logs deployment/api-gateway -n verifywise-dev
   kubectl describe configmap api-gateway-jwt-config -n verifywise-dev
   ```

### Emergency Contacts

- **DevOps Team**: For infrastructure and deployment issues
- **Backend Team**: For microservices functionality issues
- **Database Team**: For data consistency or performance issues
- **Security Team**: For authentication or authorization issues

## Success Criteria

The decommissioning is considered successful when:

- ✅ All microservices are running and healthy
- ✅ API Gateway routes 100% traffic to microservices
- ✅ No feature flags remain in configuration
- ✅ Monolithic backend has 0 running pods
- ✅ All API endpoints respond correctly
- ✅ System performance meets SLA requirements
- ✅ No increase in error rates
- ✅ Monitoring and alerting are functional
- ✅ Complete backup and documentation are created

## Next Steps After Decommissioning

1. **Continuous Monitoring**: Monitor system for 48-72 hours
2. **Performance Optimization**: Tune service configurations based on usage
3. **Cost Optimization**: Right-size resources based on actual usage
4. **Security Review**: Conduct security audit of new architecture
5. **Team Training**: Update team documentation and runbooks
6. **Celebration**: Acknowledge the successful migration! 🎉

## Migration Benefits Realized

After successful decommissioning, you will have achieved:

### Technical Benefits
- **Independent Deployability**: Deploy services without affecting others
- **Horizontal Scaling**: Scale services based on individual load
- **Technology Flexibility**: Use appropriate tech stack per service
- **Fault Isolation**: Service failures don't cascade
- **Better Resource Utilization**: Optimize resources per service

### Organizational Benefits
- **Team Autonomy**: Teams own their services end-to-end
- **Faster Development**: Parallel development across teams
- **Reduced Coordination**: Less coordination needed for releases
- **Specialized Expertise**: Teams can specialize in domains

### Operational Benefits
- **Improved Observability**: Better monitoring and tracing
- **Enhanced Security**: Service-level security controls
- **Better Disaster Recovery**: Granular backup and recovery
- **Simplified Debugging**: Isolated service logs and metrics

---

**Document Version**: 1.0  
**Last Updated**: $(date)  
**Migration Status**: Ready for Decommissioning ✅

For questions or issues, contact the DevOps team or refer to the troubleshooting section above.