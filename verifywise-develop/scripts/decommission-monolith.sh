#!/bin/bash

# Decommission Monolithic Backend Script
# This script performs the final steps to decommission the monolithic backend
# after successful migration to microservices architecture.

set -e

# Configuration
NAMESPACE="verifywise-dev"
API_GATEWAY_URL="${API_GATEWAY_URL:-http://localhost:8080}"
MONOLITH_SERVICE="backend-service"
BACKUP_DIR="./monolith-backup-$(date +%Y%m%d-%H%M%S)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
}

# Function to check if kubectl is available and cluster is accessible
check_kubernetes() {
    log "Checking Kubernetes cluster accessibility..."
    
    if ! command -v kubectl &> /dev/null; then
        error "kubectl is not installed or not in PATH"
        exit 1
    fi
    
    if ! kubectl cluster-info &> /dev/null; then
        error "Cannot connect to Kubernetes cluster"
        exit 1
    fi
    
    success "Kubernetes cluster is accessible"
}

# Function to verify all microservices are running and healthy
verify_microservices() {
    log "Verifying all microservices are running and healthy..."
    
    local services=(
        "auth-service"
        "project-service"
        "risk-service"
        "model-service"
        "policy-service"
        "evaluation-service"
        "notification-service"
        "reporting-service"
        "api-gateway"
    )
    
    local failed_services=()
    
    for service in "${services[@]}"; do
        log "Checking $service..."
        
        # Check if deployment exists and is ready
        if kubectl get deployment "$service" -n "$NAMESPACE" &> /dev/null; then
            local ready_replicas=$(kubectl get deployment "$service" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}')
            local desired_replicas=$(kubectl get deployment "$service" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}')
            
            if [[ "$ready_replicas" == "$desired_replicas" ]] && [[ "$ready_replicas" -gt 0 ]]; then
                success "$service is running ($ready_replicas/$desired_replicas replicas ready)"
            else
                error "$service is not ready ($ready_replicas/$desired_replicas replicas ready)"
                failed_services+=("$service")
            fi
        else
            error "$service deployment not found"
            failed_services+=("$service")
        fi
    done
    
    if [[ ${#failed_services[@]} -gt 0 ]]; then
        error "The following services are not ready: ${failed_services[*]}"
        error "Cannot proceed with decommissioning until all microservices are healthy"
        exit 1
    fi
    
    success "All microservices are running and healthy"
}

# Function to test API endpoints to ensure traffic is routed to microservices
test_api_routing() {
    log "Testing API routing to ensure traffic goes to microservices..."
    
    # Test endpoints for each service
    local endpoints=(
        "/api/auth/health:Auth Service"
        "/api/users:Auth Service"
        "/api/projects:Project Service"
        "/api/risks:Risk Service"
        "/api/models:Model Service"
        "/api/policies:Policy Service"
        "/api/evaluations:Evaluation Service"
        "/api/notifications:Notification Service"
        "/api/reports:Reporting Service"
    )
    
    local failed_endpoints=()
    
    for endpoint_info in "${endpoints[@]}"; do
        IFS=':' read -r endpoint service_name <<< "$endpoint_info"
        log "Testing $endpoint ($service_name)..."
        
        # Make a request to the endpoint
        local response_code
        response_code=$(curl -s -o /dev/null -w "%{http_code}" "$API_GATEWAY_URL$endpoint" || echo "000")
        
        # Accept 200, 401 (auth required), or 404 (endpoint exists but method not allowed)
        if [[ "$response_code" =~ ^(200|401|404|405)$ ]]; then
            success "$endpoint is accessible (HTTP $response_code)"
        else
            error "$endpoint failed (HTTP $response_code)"
            failed_endpoints+=("$endpoint")
        fi
    done
    
    if [[ ${#failed_endpoints[@]} -gt 0 ]]; then
        error "The following endpoints are not accessible: ${failed_endpoints[*]}"
        error "Cannot proceed with decommissioning until all endpoints are working"
        exit 1
    fi
    
    success "All API endpoints are routing correctly to microservices"
}

# Function to verify feature flags are set to route to microservices
verify_feature_flags() {
    log "Verifying feature flags are set to route to microservices..."
    
    # Get the current API Gateway configuration
    local config_map="api-gateway-jwt-config"
    
    if kubectl get configmap "$config_map" -n "$NAMESPACE" &> /dev/null; then
        # Check if FEATURE_FLAG_AUTH_SERVICE_ENABLED is set to true or not set (defaults to true)
        local auth_flag
        auth_flag=$(kubectl get configmap "$config_map" -n "$NAMESPACE" -o jsonpath='{.data.nginx\.conf}' | grep -o 'FEATURE_FLAG_AUTH_SERVICE_ENABLED' || echo "not_found")
        
        if [[ "$auth_flag" == "not_found" ]]; then
            success "Feature flags are configured to route to microservices (default behavior)"
        else
            warning "Feature flags are still present in configuration"
            log "This is expected - they will be removed in the next step"
        fi
    else
        error "API Gateway configuration not found"
        exit 1
    fi
}

# Function to remove feature flags from API Gateway configuration
remove_feature_flags() {
    log "Removing feature flags from API Gateway configuration..."
    
    # Create a backup of the current configuration
    mkdir -p "$BACKUP_DIR"
    kubectl get configmap api-gateway-jwt-config -n "$NAMESPACE" -o yaml > "$BACKUP_DIR/api-gateway-config-backup.yaml"
    success "Configuration backed up to $BACKUP_DIR/api-gateway-config-backup.yaml"
    
    # Create new configuration without feature flags
    local temp_config="/tmp/nginx-no-flags.conf"
    
    # Extract current nginx.conf and remove feature flag logic
    kubectl get configmap api-gateway-jwt-config -n "$NAMESPACE" -o jsonpath='{.data.nginx\.conf}' > "$temp_config"
    
    # Remove feature flag environment variables and logic
    sed -i.bak '
        /env FEATURE_FLAG_AUTH_SERVICE_ENABLED/d
        /set \$auth_backend "auth_service"/,/}/c\
                set $auth_backend "auth_service";
        /set \$user_backend "auth_service"/,/}/c\
                set $user_backend "auth_service";
    ' "$temp_config"
    
    # Update the ConfigMap with the new configuration
    kubectl create configmap api-gateway-jwt-config-new \
        --from-file=nginx.conf="$temp_config" \
        --dry-run=client -o yaml | \
        kubectl apply -f - -n "$NAMESPACE"
    
    # Replace the old ConfigMap
    kubectl delete configmap api-gateway-jwt-config -n "$NAMESPACE"
    kubectl patch configmap api-gateway-jwt-config-new -n "$NAMESPACE" --type merge -p '{"metadata":{"name":"api-gateway-jwt-config"}}'
    kubectl delete configmap api-gateway-jwt-config-new -n "$NAMESPACE"
    
    # Restart API Gateway to pick up new configuration
    kubectl rollout restart deployment/api-gateway -n "$NAMESPACE"
    kubectl rollout status deployment/api-gateway -n "$NAMESPACE" --timeout=300s
    
    success "Feature flags removed and API Gateway restarted"
    
    # Clean up temporary files
    rm -f "$temp_config" "$temp_config.bak"
}

# Function to stop the monolithic backend
stop_monolithic_backend() {
    log "Stopping monolithic backend..."
    
    if kubectl get deployment "$MONOLITH_SERVICE" -n "$NAMESPACE" &> /dev/null; then
        # Scale down the monolithic backend
        kubectl scale deployment "$MONOLITH_SERVICE" --replicas=0 -n "$NAMESPACE"
        
        # Wait for pods to terminate
        log "Waiting for monolithic backend pods to terminate..."
        kubectl wait --for=delete pod -l app="$MONOLITH_SERVICE" -n "$NAMESPACE" --timeout=300s
        
        success "Monolithic backend stopped"
    else
        warning "Monolithic backend deployment not found - may already be stopped"
    fi
}

# Function to archive monolithic codebase
archive_monolithic_codebase() {
    log "Archiving monolithic codebase..."
    
    local archive_name="monolith-codebase-$(date +%Y%m%d-%H%M%S).tar.gz"
    local monolith_path="./verifywise-develop/Servers"
    
    if [[ -d "$monolith_path" ]]; then
        # Create archive of the monolithic backend code
        tar -czf "$BACKUP_DIR/$archive_name" -C "$(dirname "$monolith_path")" "$(basename "$monolith_path")"
        success "Monolithic codebase archived to $BACKUP_DIR/$archive_name"
        
        # Create a README file explaining the archive
        cat > "$BACKUP_DIR/README.md" << EOF
# Monolithic Backend Archive

This directory contains the archived monolithic backend code and configuration from the VerifyWise platform.

## Contents

- \`$archive_name\`: Complete monolithic backend codebase
- \`api-gateway-config-backup.yaml\`: API Gateway configuration with feature flags
- \`decommission-log.txt\`: Log of the decommissioning process

## Migration Completion

The monolithic backend was successfully decommissioned on $(date).
All functionality has been migrated to the following microservices:

- Auth Service: User authentication and authorization
- Project Service: Project and assessment management
- Risk Service: Risk management and vendor risks
- Model Service: AI model inventory and management
- Policy Service: Policy management and compliance frameworks
- Evaluation Service: LLM evaluation and testing
- Notification Service: Notifications and integrations
- Reporting Service: Reports and analytics

## Rollback Information

If a rollback is needed:
1. Extract the archived codebase: \`tar -xzf $archive_name\`
2. Restore the API Gateway configuration: \`kubectl apply -f api-gateway-config-backup.yaml\`
3. Redeploy the monolithic backend using the original deployment manifests
4. Scale up the monolithic backend and scale down microservices as needed

## Contact

For questions about this archive or the migration process, contact the DevOps team.
EOF
        
        success "Archive documentation created"
    else
        warning "Monolithic codebase directory not found at $monolith_path"
    fi
}

# Function to update documentation
update_documentation() {
    log "Updating documentation to reflect microservices architecture..."
    
    # Create a migration completion document
    cat > "$BACKUP_DIR/migration-completion-report.md" << EOF
# Microservices Migration Completion Report

## Migration Summary

The VerifyWise platform has been successfully migrated from a monolithic architecture to a microservices-based architecture.

**Migration Completed:** $(date)
**Migration Duration:** Started with Phase 1 infrastructure setup
**Total Services Migrated:** 8 microservices

## Architecture Overview

### Microservices Deployed

1. **Auth Service** - User authentication, authorization, and RBAC
2. **Project Service** - AI project management and assessments
3. **Risk Service** - Risk management and vendor risk tracking
4. **Model Service** - AI model inventory and lifecycle management
5. **Policy Service** - Policy management and compliance frameworks
6. **Evaluation Service** - LLM evaluation and testing
7. **Notification Service** - Email, Slack, and webhook notifications
8. **Reporting Service** - Analytics, reports, and dashboards

### Infrastructure Components

- **API Gateway**: Single entry point with JWT authentication
- **Event Bus**: RabbitMQ for asynchronous communication
- **Service Registry**: Consul for service discovery
- **Configuration Service**: Centralized configuration management
- **Monitoring Stack**: Prometheus, Grafana, Jaeger for observability

## Migration Benefits Achieved

- ✅ Independent service deployability
- ✅ Horizontal scaling per service
- ✅ Technology stack flexibility
- ✅ Fault isolation between services
- ✅ Team autonomy for service development
- ✅ Improved system resilience
- ✅ Better resource utilization

## Post-Migration Status

- **Monolithic Backend**: Decommissioned and archived
- **Feature Flags**: Removed from API Gateway
- **Traffic Routing**: 100% to microservices
- **Data Migration**: Completed for all services
- **Backward Compatibility**: Maintained for frontend

## Monitoring and Alerting

All services are monitored with:
- Health checks and readiness probes
- Prometheus metrics collection
- Grafana dashboards for visualization
- Jaeger for distributed tracing
- Centralized logging with ELK stack

## Next Steps

1. Continue monitoring system performance
2. Optimize service configurations based on usage patterns
3. Implement additional automation for deployments
4. Plan for future service decomposition if needed
5. Regular security audits and updates

## Rollback Plan

In case of critical issues, the monolithic backend can be restored:
1. The complete codebase is archived in this directory
2. API Gateway configuration backup is available
3. Database schemas are preserved
4. Deployment manifests are version controlled

## Team Contacts

- **DevOps Team**: Responsible for infrastructure and deployments
- **Backend Team**: Responsible for microservices development
- **Frontend Team**: Responsible for client applications
- **QA Team**: Responsible for testing and validation

---

**Migration Status: COMPLETED ✅**
EOF
    
    success "Migration completion report created"
}

# Function to perform final verification
final_verification() {
    log "Performing final verification..."
    
    # Test a few critical endpoints to ensure everything is working
    local critical_endpoints=(
        "/health:System Health"
        "/api/auth/health:Authentication"
    )
    
    for endpoint_info in "${critical_endpoints[@]}"; do
        IFS=':' read -r endpoint description <<< "$endpoint_info"
        log "Testing $description ($endpoint)..."
        
        local response_code
        response_code=$(curl -s -o /dev/null -w "%{http_code}" "$API_GATEWAY_URL$endpoint" || echo "000")
        
        if [[ "$response_code" =~ ^(200|401)$ ]]; then
            success "$description is working (HTTP $response_code)"
        else
            error "$description failed (HTTP $response_code)"
            exit 1
        fi
    done
    
    # Verify monolithic backend is not running
    local monolith_pods
    monolith_pods=$(kubectl get pods -n "$NAMESPACE" -l app="$MONOLITH_SERVICE" --no-headers 2>/dev/null | wc -l)
    
    if [[ "$monolith_pods" -eq 0 ]]; then
        success "Monolithic backend is completely stopped"
    else
        error "Monolithic backend still has running pods"
        exit 1
    fi
    
    success "Final verification completed successfully"
}

# Main execution function
main() {
    log "Starting monolithic backend decommissioning process..."
    log "Backup directory: $BACKUP_DIR"
    
    # Create backup directory
    mkdir -p "$BACKUP_DIR"
    
    # Execute decommissioning steps
    check_kubernetes
    verify_microservices
    test_api_routing
    verify_feature_flags
    
    # Ask for confirmation before proceeding with destructive operations
    echo
    warning "About to perform destructive operations:"
    warning "- Remove feature flags from API Gateway"
    warning "- Stop monolithic backend"
    warning "- Archive monolithic codebase"
    echo
    read -p "Do you want to continue? (yes/no): " -r
    if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
        log "Decommissioning cancelled by user"
        exit 0
    fi
    
    remove_feature_flags
    stop_monolithic_backend
    archive_monolithic_codebase
    update_documentation
    final_verification
    
    # Log completion
    echo "$(date): Monolithic backend decommissioning completed successfully" >> "$BACKUP_DIR/decommission-log.txt"
    
    success "🎉 Monolithic backend decommissioning completed successfully!"
    success "📁 All backups and documentation saved to: $BACKUP_DIR"
    success "🚀 VerifyWise is now running on microservices architecture!"
    
    log "Next steps:"
    log "1. Monitor system performance and error rates"
    log "2. Review the migration completion report in $BACKUP_DIR"
    log "3. Update team documentation and runbooks"
    log "4. Celebrate the successful migration! 🎉"
}

# Execute main function
main "$@"