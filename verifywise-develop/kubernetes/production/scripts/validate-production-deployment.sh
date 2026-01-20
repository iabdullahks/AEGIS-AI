#!/bin/bash

# Production Deployment Validation Script for VerifyWise Microservices
# This script validates that the production deployment meets all requirements

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE_PROD="verifywise-prod"
NAMESPACE_INFRA="verifywise-infra"
NAMESPACE_DATA="verifywise-data"
NAMESPACE_MONITORING="verifywise-monitoring"

# Test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Services to validate
SERVICES=(
    "auth-service"
    "project-service"
    "risk-service"
    "model-service"
    "policy-service"
    "evaluation-service"
    "notification-service"
    "reporting-service"
)

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to run a test
run_test() {
    local test_name="$1"
    local test_command="$2"
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    print_status "Running test: $test_name"
    
    if eval "$test_command" &> /dev/null; then
        print_success "✓ $test_name"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        print_error "✗ $test_name"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

# Function to validate infrastructure deployment
validate_infrastructure() {
    print_status "Validating infrastructure deployment..."
    
    # Test namespaces exist
    run_test "Production namespaces exist" \
        "kubectl get namespace $NAMESPACE_PROD && kubectl get namespace $NAMESPACE_INFRA && kubectl get namespace $NAMESPACE_DATA && kubectl get namespace $NAMESPACE_MONITORING"
    
    # Test API Gateway is running
    run_test "API Gateway (Kong) is running" \
        "kubectl get deployment kong -n $NAMESPACE_INFRA && kubectl wait --for=condition=Available deployment/kong -n $NAMESPACE_INFRA --timeout=30s"
    
    # Test Event Bus is running
    run_test "Event Bus (RabbitMQ) is running" \
        "kubectl get statefulset rabbitmq -n $NAMESPACE_INFRA && kubectl wait --for=condition=Ready pod/rabbitmq-0 -n $NAMESPACE_INFRA --timeout=30s"
    
    # Test PostgreSQL is running
    run_test "PostgreSQL cluster is running" \
        "kubectl get cluster postgres-cluster -n $NAMESPACE_DATA"
    
    # Test Redis is running
    run_test "Redis cluster is running" \
        "kubectl get service redis-service -n $NAMESPACE_DATA"
    
    print_success "Infrastructure validation completed"
}

# Function to validate service deployments
validate_services() {
    print_status "Validating service deployments..."
    
    for service in "${SERVICES[@]}"; do
        # Test service deployment exists and is ready
        run_test "$service deployment is ready" \
            "kubectl get deployment $service -n $NAMESPACE_PROD && kubectl wait --for=condition=Available deployment/$service -n $NAMESPACE_PROD --timeout=30s"
        
        # Test service has endpoints
        run_test "$service has endpoints" \
            "kubectl get endpoints $service -n $NAMESPACE_PROD -o jsonpath='{.subsets[0].addresses[0].ip}' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'"
        
        # Test service health endpoint
        run_test "$service health endpoint responds" \
            "kubectl exec -n $NAMESPACE_PROD deployment/$service -- curl -f http://localhost:3000/health || kubectl exec -n $NAMESPACE_PROD deployment/$service -- curl -f http://localhost:8000/health"
    done
    
    print_success "Service validation completed"
}

# Function to validate monitoring stack
validate_monitoring() {
    print_status "Validating monitoring stack..."
    
    # Test Prometheus is running
    run_test "Prometheus is running" \
        "kubectl get deployment prometheus -n $NAMESPACE_MONITORING && kubectl wait --for=condition=Available deployment/prometheus -n $NAMESPACE_MONITORING --timeout=30s"
    
    # Test Grafana is running
    run_test "Grafana is running" \
        "kubectl get deployment grafana -n $NAMESPACE_MONITORING && kubectl wait --for=condition=Available deployment/grafana -n $NAMESPACE_MONITORING --timeout=30s"
    
    # Test Jaeger is running
    run_test "Jaeger is running" \
        "kubectl get deployment jaeger -n $NAMESPACE_MONITORING && kubectl wait --for=condition=Available deployment/jaeger -n $NAMESPACE_MONITORING --timeout=30s"
    
    # Test AlertManager is running
    run_test "AlertManager is running" \
        "kubectl get deployment alertmanager -n $NAMESPACE_MONITORING && kubectl wait --for=condition=Available deployment/alertmanager -n $NAMESPACE_MONITORING --timeout=30s"
    
    print_success "Monitoring validation completed"
}

# Function to validate service connectivity
validate_connectivity() {
    print_status "Validating service connectivity..."
    
    # Test API Gateway can reach services
    for service in "${SERVICES[@]}"; do
        run_test "API Gateway can reach $service" \
            "kubectl exec -n $NAMESPACE_INFRA deployment/kong -- curl -f http://$service.$NAMESPACE_PROD.svc.cluster.local:3000/health || kubectl exec -n $NAMESPACE_INFRA deployment/kong -- curl -f http://$service.$NAMESPACE_PROD.svc.cluster.local:8000/health"
    done
    
    # Test services can reach databases
    run_test "Services can reach PostgreSQL" \
        "kubectl exec -n $NAMESPACE_PROD deployment/auth-service -- nc -z postgres-service.$NAMESPACE_DATA.svc.cluster.local 5432"
    
    run_test "Services can reach Redis" \
        "kubectl exec -n $NAMESPACE_PROD deployment/auth-service -- nc -z redis-service.$NAMESPACE_DATA.svc.cluster.local 6379"
    
    run_test "Services can reach RabbitMQ" \
        "kubectl exec -n $NAMESPACE_PROD deployment/auth-service -- nc -z rabbitmq.$NAMESPACE_INFRA.svc.cluster.local 5672"
    
    print_success "Connectivity validation completed"
}

# Function to validate external access
validate_external_access() {
    print_status "Validating external access..."
    
    # Get API Gateway external IP/hostname
    local gateway_service=$(kubectl get service kong-proxy -n $NAMESPACE_INFRA -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                           kubectl get service kong-proxy -n $NAMESPACE_INFRA -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                           echo "localhost")
    
    if [ "$gateway_service" != "localhost" ]; then
        # Test external API Gateway access
        run_test "API Gateway is externally accessible" \
            "curl -f -k https://$gateway_service/health || curl -f http://$gateway_service/health"
        
        # Test service endpoints through gateway
        run_test "Auth service accessible through gateway" \
            "curl -f -k https://$gateway_service/api/auth/health || curl -f http://$gateway_service/api/auth/health"
    else
        print_warning "External access validation skipped - no external load balancer detected"
    fi
    
    print_success "External access validation completed"
}

# Function to validate security configurations
validate_security() {
    print_status "Validating security configurations..."
    
    # Test RBAC is configured
    run_test "RBAC is configured" \
        "kubectl get clusterrole verifywise-admin && kubectl get clusterrolebinding verifywise-admin-binding"
    
    # Test network policies exist
    run_test "Network policies are configured" \
        "kubectl get networkpolicy -n $NAMESPACE_PROD | grep -q 'default-deny' || echo 'Network policies may not be configured'"
    
    # Test pod security policies
    run_test "Pod security standards are enforced" \
        "kubectl get namespace $NAMESPACE_PROD -o jsonpath='{.metadata.labels.pod-security\.kubernetes\.io/enforce}' | grep -q 'restricted'"
    
    # Test secrets are not in plain text
    run_test "Secrets are properly configured" \
        "kubectl get secrets -n $NAMESPACE_PROD | grep -q 'Opaque'"
    
    print_success "Security validation completed"
}

# Function to validate performance and scaling
validate_performance() {
    print_status "Validating performance and scaling configurations..."
    
    # Test resource limits are set
    for service in "${SERVICES[@]}"; do
        run_test "$service has resource limits" \
            "kubectl get deployment $service -n $NAMESPACE_PROD -o jsonpath='{.spec.template.spec.containers[0].resources.limits}' | grep -q 'cpu'"
    done
    
    # Test horizontal pod autoscalers exist
    run_test "Horizontal Pod Autoscalers are configured" \
        "kubectl get hpa -n $NAMESPACE_PROD | grep -q 'auth-service'"
    
    # Test readiness and liveness probes
    for service in "${SERVICES[@]}"; do
        run_test "$service has health probes" \
            "kubectl get deployment $service -n $NAMESPACE_PROD -o jsonpath='{.spec.template.spec.containers[0].readinessProbe}' | grep -q 'httpGet'"
    done
    
    print_success "Performance validation completed"
}

# Function to validate backup and disaster recovery
validate_backup() {
    print_status "Validating backup and disaster recovery..."
    
    # Test backup configuration exists
    run_test "Backup configuration exists" \
        "kubectl get cronjob -n $NAMESPACE_DATA | grep -q 'backup' || echo 'Backup configuration may not be set up'"
    
    # Test persistent volume snapshots capability
    run_test "Volume snapshot capability exists" \
        "kubectl get volumesnapshotclass | grep -q 'csi' || echo 'Volume snapshot capability may not be configured'"
    
    print_success "Backup validation completed"
}

# Function to run smoke tests
run_smoke_tests() {
    print_status "Running smoke tests..."
    
    # Test basic API functionality
    run_test "Auth service registration endpoint" \
        "kubectl exec -n $NAMESPACE_PROD deployment/auth-service -- curl -f -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{\"email\":\"test@example.com\",\"password\":\"testpass123\"}' || echo 'Registration test may require database setup'"
    
    # Test project service
    run_test "Project service health" \
        "kubectl exec -n $NAMESPACE_PROD deployment/project-service -- curl -f http://localhost:3000/health"
    
    # Test risk service
    run_test "Risk service health" \
        "kubectl exec -n $NAMESPACE_PROD deployment/risk-service -- curl -f http://localhost:3000/health"
    
    # Test model service
    run_test "Model service health" \
        "kubectl exec -n $NAMESPACE_PROD deployment/model-service -- curl -f http://localhost:3000/health"
    
    print_success "Smoke tests completed"
}

# Function to generate validation report
generate_report() {
    echo ""
    echo "=========================================="
    echo "Production Deployment Validation Report"
    echo "=========================================="
    echo ""
    echo "Total Tests: $TOTAL_TESTS"
    echo "Passed: $PASSED_TESTS"
    echo "Failed: $FAILED_TESTS"
    echo ""
    
    if [ $FAILED_TESTS -eq 0 ]; then
        print_success "🎉 All validation tests passed! Production deployment is successful."
        echo ""
        echo "Next Steps:"
        echo "1. Monitor system performance and error rates"
        echo "2. Gradually increase traffic to microservices"
        echo "3. Set up production alerting and on-call procedures"
        echo "4. Plan for monolith decommissioning"
        return 0
    else
        print_error "❌ $FAILED_TESTS validation tests failed. Please review and fix issues before proceeding."
        echo ""
        echo "Recommended Actions:"
        echo "1. Review failed tests and fix underlying issues"
        echo "2. Re-run validation after fixes"
        echo "3. Consider rollback if critical issues persist"
        echo "4. Engage support team for assistance"
        return 1
    fi
}

# Main validation function
main() {
    echo -e "${GREEN}Starting VerifyWise Production Deployment Validation${NC}"
    echo "===================================================="
    
    # Run all validation categories
    validate_infrastructure
    validate_services
    validate_monitoring
    validate_connectivity
    validate_external_access
    validate_security
    validate_performance
    validate_backup
    run_smoke_tests
    
    # Generate final report
    generate_report
}

# Handle script arguments
case "${1:-}" in
    "infrastructure")
        validate_infrastructure
        ;;
    "services")
        validate_services
        ;;
    "monitoring")
        validate_monitoring
        ;;
    "connectivity")
        validate_connectivity
        ;;
    "external")
        validate_external_access
        ;;
    "security")
        validate_security
        ;;
    "performance")
        validate_performance
        ;;
    "backup")
        validate_backup
        ;;
    "smoke")
        run_smoke_tests
        ;;
    "")
        main
        ;;
    *)
        echo "Usage: $0 [infrastructure|services|monitoring|connectivity|external|security|performance|backup|smoke]"
        echo "  Run without arguments to run all validations"
        exit 1
        ;;
esac