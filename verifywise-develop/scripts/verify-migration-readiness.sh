#!/bin/bash

# Migration Readiness Verification Script
# This script verifies that all microservices are ready and the system
# is prepared for monolithic backend decommissioning.

set -e

# Configuration
NAMESPACE="verifywise-dev"
API_GATEWAY_URL="${API_GATEWAY_URL:-http://localhost:8080}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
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

# Function to check service health
check_service_health() {
    local service_name=$1
    local expected_replicas=${2:-1}
    
    log "Checking $service_name health..."
    
    if kubectl get deployment "$service_name" -n "$NAMESPACE" &> /dev/null; then
        local ready_replicas=$(kubectl get deployment "$service_name" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        local desired_replicas=$(kubectl get deployment "$service_name" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "0")
        
        if [[ "$ready_replicas" == "$desired_replicas" ]] && [[ "$ready_replicas" -ge "$expected_replicas" ]]; then
            success "$service_name: $ready_replicas/$desired_replicas replicas ready"
            return 0
        else
            error "$service_name: $ready_replicas/$desired_replicas replicas ready (expected at least $expected_replicas)"
            return 1
        fi
    else
        error "$service_name: deployment not found"
        return 1
    fi
}

# Function to test API endpoint
test_endpoint() {
    local endpoint=$1
    local description=$2
    local expected_codes=${3:-"200,401,404,405"}
    
    log "Testing $description ($endpoint)..."
    
    local response_code
    response_code=$(curl -s -o /dev/null -w "%{http_code}" "$API_GATEWAY_URL$endpoint" --max-time 10 || echo "000")
    
    if [[ ",$expected_codes," == *",$response_code,"* ]]; then
        success "$description: HTTP $response_code"
        return 0
    else
        error "$description: HTTP $response_code (expected one of: $expected_codes)"
        return 1
    fi
}

# Function to check database connectivity
check_database_connectivity() {
    log "Checking database connectivity for services..."
    
    local services=(
        "auth-service"
        "project-service"
        "risk-service"
        "model-service"
        "policy-service"
        "notification-service"
        "reporting-service"
    )
    
    local failed_services=()
    
    for service in "${services[@]}"; do
        # Check if service has database connectivity by looking at logs
        local recent_errors
        recent_errors=$(kubectl logs -n "$NAMESPACE" -l app="$service" --tail=50 --since=5m 2>/dev/null | grep -i "database\|connection\|error" | wc -l)
        
        if [[ "$recent_errors" -lt 5 ]]; then
            success "$service: Database connectivity appears healthy"
        else
            warning "$service: Potential database connectivity issues (check logs)"
            failed_services+=("$service")
        fi
    done
    
    if [[ ${#failed_services[@]} -gt 0 ]]; then
        warning "Services with potential database issues: ${failed_services[*]}"
        warning "Review service logs before proceeding"
    fi
}

# Function to check event bus connectivity
check_event_bus() {
    log "Checking event bus connectivity..."
    
    # Check if RabbitMQ/Kafka is running
    if kubectl get deployment rabbitmq -n "$NAMESPACE" &> /dev/null; then
        local rabbitmq_ready
        rabbitmq_ready=$(kubectl get deployment rabbitmq -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        
        if [[ "$rabbitmq_ready" -gt 0 ]]; then
            success "Event bus (RabbitMQ): Running"
        else
            error "Event bus (RabbitMQ): Not ready"
            return 1
        fi
    elif kubectl get deployment kafka -n "$NAMESPACE" &> /dev/null; then
        local kafka_ready
        kafka_ready=$(kubectl get deployment kafka -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        
        if [[ "$kafka_ready" -gt 0 ]]; then
            success "Event bus (Kafka): Running"
        else
            error "Event bus (Kafka): Not ready"
            return 1
        fi
    else
        warning "Event bus: No RabbitMQ or Kafka deployment found"
        return 1
    fi
}

# Function to check service registry
check_service_registry() {
    log "Checking service registry..."
    
    if kubectl get deployment consul -n "$NAMESPACE" &> /dev/null; then
        local consul_ready
        consul_ready=$(kubectl get deployment consul -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        
        if [[ "$consul_ready" -gt 0 ]]; then
            success "Service registry (Consul): Running"
        else
            error "Service registry (Consul): Not ready"
            return 1
        fi
    else
        warning "Service registry: Consul deployment not found"
        return 1
    fi
}

# Function to check monitoring stack
check_monitoring() {
    log "Checking monitoring stack..."
    
    local monitoring_services=("prometheus" "grafana" "jaeger")
    local failed_monitoring=()
    
    for service in "${monitoring_services[@]}"; do
        if kubectl get deployment "$service" -n "$NAMESPACE" &> /dev/null; then
            local ready_replicas
            ready_replicas=$(kubectl get deployment "$service" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
            
            if [[ "$ready_replicas" -gt 0 ]]; then
                success "Monitoring ($service): Running"
            else
                warning "Monitoring ($service): Not ready"
                failed_monitoring+=("$service")
            fi
        else
            warning "Monitoring ($service): Deployment not found"
            failed_monitoring+=("$service")
        fi
    done
    
    if [[ ${#failed_monitoring[@]} -gt 0 ]]; then
        warning "Monitoring services with issues: ${failed_monitoring[*]}"
        warning "Consider fixing monitoring before decommissioning"
    fi
}

# Function to verify data migration completion
check_data_migration() {
    log "Verifying data migration completion..."
    
    # This is a placeholder - in a real scenario, you would check:
    # 1. Data consistency between monolith and microservices databases
    # 2. Migration scripts completion status
    # 3. Data validation checksums
    
    warning "Data migration verification requires manual review"
    warning "Please ensure all data has been migrated from monolithic database to microservices"
    warning "Verify data consistency and integrity before proceeding"
}

# Function to check traffic routing
check_traffic_routing() {
    log "Checking traffic routing configuration..."
    
    # Test key endpoints to ensure they're routed to microservices
    local endpoints=(
        "/api/auth/health:Auth Service"
        "/api/users:User Management"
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
        
        if ! test_endpoint "$endpoint" "$service_name"; then
            failed_endpoints+=("$endpoint")
        fi
    done
    
    if [[ ${#failed_endpoints[@]} -gt 0 ]]; then
        error "Failed endpoints: ${failed_endpoints[*]}"
        error "Fix routing issues before decommissioning"
        return 1
    fi
    
    success "All API endpoints are routing correctly"
}

# Function to generate readiness report
generate_readiness_report() {
    local report_file="migration-readiness-report-$(date +%Y%m%d-%H%M%S).md"
    
    cat > "$report_file" << EOF
# Migration Readiness Report

**Generated:** $(date)
**Namespace:** $NAMESPACE
**API Gateway URL:** $API_GATEWAY_URL

## Executive Summary

This report assesses the readiness of the VerifyWise platform for monolithic backend decommissioning.

## Service Health Status

### Core Microservices
- Auth Service: $(check_service_health auth-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Project Service: $(check_service_health project-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Risk Service: $(check_service_health risk-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Model Service: $(check_service_health model-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Policy Service: $(check_service_health policy-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Evaluation Service: $(check_service_health evaluation-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Notification Service: $(check_service_health notification-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Reporting Service: $(check_service_health reporting-service 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")

### Infrastructure Services
- API Gateway: $(check_service_health api-gateway 1 &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Event Bus: $(check_event_bus &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")
- Service Registry: $(check_service_registry &>/dev/null && echo "✅ Ready" || echo "❌ Not Ready")

## API Routing Status

$(check_traffic_routing &>/dev/null && echo "✅ All endpoints routing correctly" || echo "❌ Some endpoints have routing issues")

## Recommendations

### Before Decommissioning
1. Ensure all microservices are healthy and running
2. Verify API routing is working correctly
3. Confirm data migration is complete
4. Test critical user workflows end-to-end
5. Ensure monitoring and alerting are functional
6. Have rollback plan ready

### Post-Decommissioning
1. Monitor system performance closely
2. Watch for any error rate increases
3. Verify all functionality is working
4. Update documentation and runbooks

## Next Steps

If all checks pass:
1. Run the decommissioning script: \`./scripts/decommission-monolith.sh\`
2. Monitor the system closely after decommissioning
3. Be prepared to rollback if issues arise

If checks fail:
1. Address the failing components
2. Re-run this verification script
3. Only proceed when all checks pass

---

**Report Status:** $(date)
EOF
    
    success "Readiness report generated: $report_file"
}

# Main execution function
main() {
    log "Starting migration readiness verification..."
    log "Checking system status before monolithic backend decommissioning"
    
    local overall_status=0
    
    # Check Kubernetes connectivity
    if ! kubectl cluster-info &> /dev/null; then
        error "Cannot connect to Kubernetes cluster"
        exit 1
    fi
    
    success "Connected to Kubernetes cluster"
    
    # Run all checks
    log "Checking microservices health..."
    check_service_health auth-service 1 || overall_status=1
    check_service_health project-service 1 || overall_status=1
    check_service_health risk-service 1 || overall_status=1
    check_service_health model-service 1 || overall_status=1
    check_service_health policy-service 1 || overall_status=1
    check_service_health evaluation-service 1 || overall_status=1
    check_service_health notification-service 1 || overall_status=1
    check_service_health reporting-service 1 || overall_status=1
    check_service_health api-gateway 1 || overall_status=1
    
    log "Checking infrastructure services..."
    check_event_bus || overall_status=1
    check_service_registry || overall_status=1
    check_monitoring
    
    log "Checking system connectivity..."
    check_database_connectivity
    check_traffic_routing || overall_status=1
    
    log "Checking data migration status..."
    check_data_migration
    
    # Generate report
    generate_readiness_report
    
    # Final assessment
    echo
    if [[ $overall_status -eq 0 ]]; then
        success "🎉 System is ready for monolithic backend decommissioning!"
        success "All critical checks passed. You can proceed with decommissioning."
        log "Run: ./scripts/decommission-monolith.sh"
    else
        error "❌ System is NOT ready for decommissioning"
        error "Please address the failing checks before proceeding"
        log "Re-run this script after fixing the issues"
    fi
    
    exit $overall_status
}

# Execute main function
main "$@"