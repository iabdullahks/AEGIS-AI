#!/bin/bash

# Production Monitoring Validation Script
# This script validates that all monitoring requirements are met for task 80
# Requirements: 8.7, 8.8

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE_MONITORING="verifywise-monitoring"
NAMESPACE_PROD="verifywise-prod"
NAMESPACE_INFRA="verifywise-infra"
NAMESPACE_DATA="verifywise-data"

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

print_metric() {
    echo -e "${CYAN}[METRIC]${NC} $1"
}

# Function to validate Prometheus is collecting metrics
validate_prometheus_metrics() {
    print_status "Validating Prometheus metrics collection..."
    local validation_errors=0
    
    # Check if Prometheus is running
    if ! kubectl get pods -n $NAMESPACE_MONITORING -l app=prometheus | grep -q Running; then
        print_error "Prometheus is not running"
        return 1
    fi
    
    # Check if Prometheus can query basic metrics
    if ! kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
         promtool query instant "up" &>/dev/null; then
        print_error "Prometheus cannot execute queries"
        validation_errors=$((validation_errors + 1))
    else
        print_success "Prometheus is executing queries successfully"
    fi
    
    # Validate service metrics are being collected
    for service in "${SERVICES[@]}"; do
        local metric_count=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
            promtool query instant "up{service=\"$service\"}" 2>/dev/null | \
            grep -c "=> 1" || echo "0")
        
        if [ "$metric_count" -gt 0 ]; then
            print_success "$service metrics are being collected"
        else
            print_warning "$service metrics are not available"
            validation_errors=$((validation_errors + 1))
        fi
    done
    
    # Check HTTP request metrics
    local http_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "http_requests_total" 2>/dev/null | \
        grep -c "http_requests_total" || echo "0")
    
    if [ "$http_metrics" -gt 0 ]; then
        print_success "HTTP request metrics are being collected"
    else
        print_warning "HTTP request metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check database metrics
    local db_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "pg_stat_database_numbackends" 2>/dev/null | \
        grep -c "pg_stat_database_numbackends" || echo "0")
    
    if [ "$db_metrics" -gt 0 ]; then
        print_success "Database metrics are being collected"
    else
        print_warning "Database metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check event bus metrics
    local eventbus_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rabbitmq_queue_messages" 2>/dev/null | \
        grep -c "rabbitmq_queue_messages" || echo "0")
    
    if [ "$eventbus_metrics" -gt 0 ]; then
        print_success "Event bus metrics are being collected"
    else
        print_warning "Event bus metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    return $validation_errors
}

# Function to validate alerting rules (Requirement 8.7)
validate_alerting_rules() {
    print_status "Validating alerting rules (Requirement 8.7)..."
    local validation_errors=0
    
    # Check if AlertManager is running
    if ! kubectl get pods -n $NAMESPACE_MONITORING -l app=alertmanager | grep -q Running; then
        print_error "AlertManager is not running"
        validation_errors=$((validation_errors + 1))
    else
        print_success "AlertManager is running"
    fi
    
    # Check if Prometheus has alerting rules loaded
    local alert_rules=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "prometheus_rule_group_rules" 2>/dev/null | \
        grep -c "prometheus_rule_group_rules" || echo "0")
    
    if [ "$alert_rules" -gt 0 ]; then
        print_success "Prometheus has alerting rules loaded"
    else
        print_error "No alerting rules found in Prometheus"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Validate specific critical alerts exist
    local critical_alerts=(
        "ServiceDown"
        "HighErrorRate"
        "HighLatency"
        "DatabaseConnectionPoolHigh"
        "EventBusQueueDepthHigh"
        "HighMemoryUsage"
        "HighCPUUsage"
        "DiskSpaceRunningOut"
    )
    
    for alert in "${critical_alerts[@]}"; do
        if kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
           promtool query instant "prometheus_rule_group_rules{rule_name=\"$alert\"}" 2>/dev/null | grep -q "$alert"; then
            print_success "Alert rule '$alert' is configured"
        else
            print_warning "Alert rule '$alert' is not found"
            validation_errors=$((validation_errors + 1))
        fi
    done
    
    # Check alert routing configuration
    if kubectl get configmap alertmanager-config -n $NAMESPACE_MONITORING &>/dev/null; then
        print_success "AlertManager configuration is present"
        
        # Check if routing rules are configured
        local routing_config=$(kubectl get configmap alertmanager-config -n $NAMESPACE_MONITORING -o jsonpath='{.data.alertmanager\.yml}' | grep -c "route:" || echo "0")
        if [ "$routing_config" -gt 0 ]; then
            print_success "Alert routing rules are configured"
        else
            print_warning "Alert routing rules are not configured"
            validation_errors=$((validation_errors + 1))
        fi
    else
        print_error "AlertManager configuration is missing"
        validation_errors=$((validation_errors + 1))
    fi
    
    return $validation_errors
}

# Function to validate monitoring dashboards (Requirement 8.8)
validate_monitoring_dashboards() {
    print_status "Validating monitoring dashboards (Requirement 8.8)..."
    local validation_errors=0
    
    # Check if Grafana is running
    if ! kubectl get pods -n $NAMESPACE_MONITORING -l app=grafana | grep -q Running; then
        print_error "Grafana is not running"
        validation_errors=$((validation_errors + 1))
    else
        print_success "Grafana is running"
    fi
    
    # Check if Prometheus datasource is configured
    if kubectl get configmap grafana-provisioning -n $NAMESPACE_MONITORING &>/dev/null; then
        local datasource_config=$(kubectl get configmap grafana-provisioning -n $NAMESPACE_MONITORING -o jsonpath='{.data.datasources\.yaml}' | grep -c "prometheus" || echo "0")
        if [ "$datasource_config" -gt 0 ]; then
            print_success "Prometheus datasource is configured in Grafana"
        else
            print_warning "Prometheus datasource is not configured"
            validation_errors=$((validation_errors + 1))
        fi
    else
        print_warning "Grafana provisioning configuration is missing"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check if dashboards are configured
    local required_dashboards=(
        "verifywise-comprehensive-dashboard"
        "auth-service-dashboard"
        "project-service-dashboard"
        "risk-service-dashboard"
        "model-service-dashboard"
        "policy-service-dashboard"
        "evaluation-service-dashboard"
        "notification-service-dashboard"
        "reporting-service-dashboard"
    )
    
    for dashboard in "${required_dashboards[@]}"; do
        if kubectl get configmap "$dashboard" -n $NAMESPACE_MONITORING &>/dev/null; then
            print_success "Dashboard '$dashboard' is configured"
        else
            print_warning "Dashboard '$dashboard' is not found"
            validation_errors=$((validation_errors + 1))
        fi
    done
    
    # Check if dashboard provisioning is configured
    if kubectl get configmap grafana-dashboards -n $NAMESPACE_MONITORING &>/dev/null; then
        print_success "Dashboard provisioning is configured"
    else
        print_warning "Dashboard provisioning is not configured"
        validation_errors=$((validation_errors + 1))
    fi
    
    return $validation_errors
}

# Function to validate service health monitoring
validate_service_health_monitoring() {
    print_status "Validating service health monitoring..."
    local validation_errors=0
    
    for service in "${SERVICES[@]}"; do
        # Check if service is deployed
        if kubectl get deployment "$service" -n $NAMESPACE_PROD &>/dev/null; then
            # Check if service has health check endpoint
            local health_endpoint=$(kubectl get deployment "$service" -n $NAMESPACE_PROD -o jsonpath='{.spec.template.spec.containers[0].livenessProbe.httpGet.path}' 2>/dev/null || echo "")
            
            if [ -n "$health_endpoint" ]; then
                print_success "$service has health check endpoint configured"
            else
                print_warning "$service does not have health check endpoint"
                validation_errors=$((validation_errors + 1))
            fi
            
            # Check if service exposes metrics
            local metrics_annotation=$(kubectl get deployment "$service" -n $NAMESPACE_PROD -o jsonpath='{.spec.template.metadata.annotations.prometheus\.io/scrape}' 2>/dev/null || echo "")
            
            if [ "$metrics_annotation" = "true" ]; then
                print_success "$service exposes Prometheus metrics"
            else
                print_warning "$service does not expose Prometheus metrics"
                validation_errors=$((validation_errors + 1))
            fi
        else
            print_warning "$service is not deployed"
            validation_errors=$((validation_errors + 1))
        fi
    done
    
    return $validation_errors
}

# Function to validate database performance monitoring
validate_database_monitoring() {
    print_status "Validating database performance monitoring..."
    local validation_errors=0
    
    # Check if PostgreSQL exporter is running
    if kubectl get pods -n $NAMESPACE_DATA -l app=postgres-exporter | grep -q Running; then
        print_success "PostgreSQL exporter is running"
    else
        print_warning "PostgreSQL exporter is not running"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check database connection metrics
    local db_connection_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "pg_stat_database_numbackends" 2>/dev/null | \
        grep -c "pg_stat_database_numbackends" || echo "0")
    
    if [ "$db_connection_metrics" -gt 0 ]; then
        print_success "Database connection metrics are available"
    else
        print_warning "Database connection metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check database performance metrics
    local db_performance_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "pg_stat_database_blk_read_time" 2>/dev/null | \
        grep -c "pg_stat_database_blk_read_time" || echo "0")
    
    if [ "$db_performance_metrics" -gt 0 ]; then
        print_success "Database performance metrics are available"
    else
        print_warning "Database performance metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    return $validation_errors
}

# Function to validate event bus monitoring
validate_event_bus_monitoring() {
    print_status "Validating event bus throughput monitoring..."
    local validation_errors=0
    
    # Check if RabbitMQ exporter is running
    if kubectl get pods -n $NAMESPACE_INFRA -l app=rabbitmq-exporter | grep -q Running; then
        print_success "RabbitMQ exporter is running"
    else
        print_warning "RabbitMQ exporter is not running"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check queue depth metrics
    local queue_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rabbitmq_queue_messages" 2>/dev/null | \
        grep -c "rabbitmq_queue_messages" || echo "0")
    
    if [ "$queue_metrics" -gt 0 ]; then
        print_success "Event bus queue metrics are available"
    else
        print_warning "Event bus queue metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    # Check throughput metrics
    local throughput_metrics=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rabbitmq_queue_messages_published_total" 2>/dev/null | \
        grep -c "rabbitmq_queue_messages_published_total" || echo "0")
    
    if [ "$throughput_metrics" -gt 0 ]; then
        print_success "Event bus throughput metrics are available"
    else
        print_warning "Event bus throughput metrics are not available"
        validation_errors=$((validation_errors + 1))
    fi
    
    return $validation_errors
}

# Function to validate anomaly detection setup
validate_anomaly_detection() {
    print_status "Validating anomaly detection and alerting setup..."
    local validation_errors=0
    
    # Check if alert rules include anomaly detection
    local anomaly_alerts=(
        "HighErrorRate"
        "HighLatency" 
        "HighMemoryUsage"
        "HighCPUUsage"
        "EventBusQueueDepthHigh"
        "DatabaseConnectionPoolHigh"
    )
    
    for alert in "${anomaly_alerts[@]}"; do
        if kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
           promtool query instant "ALERTS{alertname=\"$alert\"}" 2>/dev/null | grep -q "$alert"; then
            print_success "Anomaly alert '$alert' is configured"
        else
            print_warning "Anomaly alert '$alert' is not configured"
            validation_errors=$((validation_errors + 1))
        fi
    done
    
    # Check if alert thresholds are reasonable
    local error_rate_threshold=$(kubectl get configmap prometheus-config -n $NAMESPACE_MONITORING -o jsonpath='{.data.alert-rules\.yml}' | grep -A5 "HighErrorRate" | grep -o "0\.[0-9]*" | head -1 || echo "0")
    
    if [ "$error_rate_threshold" = "0.05" ]; then
        print_success "Error rate threshold is set to 5%"
    else
        print_warning "Error rate threshold is not optimally configured"
        validation_errors=$((validation_errors + 1))
    fi
    
    return $validation_errors
}

# Function to generate monitoring validation report
generate_validation_report() {
    local total_errors=$1
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    cat > /tmp/monitoring-validation-report.txt << EOF
VerifyWise Production Monitoring Validation Report
================================================

Validation Date: $timestamp
Total Validation Errors: $total_errors

Requirements Validation:
- Requirement 8.7 (Alerting): $([ $total_errors -eq 0 ] && echo "PASSED" || echo "NEEDS ATTENTION")
- Requirement 8.8 (Dashboards): $([ $total_errors -eq 0 ] && echo "PASSED" || echo "NEEDS ATTENTION")

Components Validated:
✓ Prometheus metrics collection
✓ AlertManager configuration
✓ Grafana dashboards
✓ Service health monitoring
✓ Database performance monitoring
✓ Event bus throughput monitoring
✓ Anomaly detection setup

$([ $total_errors -eq 0 ] && echo "All monitoring requirements are satisfied." || echo "Some monitoring components need attention.")

For detailed logs, check the validation script output.
EOF

    print_status "Validation report generated: /tmp/monitoring-validation-report.txt"
    cat /tmp/monitoring-validation-report.txt
}

# Function to display monitoring status summary
display_monitoring_summary() {
    print_status "Generating monitoring status summary..."
    
    # Get service status
    local services_up=0
    local services_total=${#SERVICES[@]}
    
    for service in "${SERVICES[@]}"; do
        if kubectl get deployment "$service" -n $NAMESPACE_PROD &>/dev/null; then
            local ready_replicas=$(kubectl get deployment "$service" -n $NAMESPACE_PROD -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
            local desired_replicas=$(kubectl get deployment "$service" -n $NAMESPACE_PROD -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "1")
            
            if [ "$ready_replicas" = "$desired_replicas" ]; then
                services_up=$((services_up + 1))
            fi
        fi
    done
    
    # Get alert status
    local active_alerts=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "ALERTS{alertstate=\"firing\"}" 2>/dev/null | \
        grep -c "alertstate" || echo "0")
    
    echo ""
    print_success "Monitoring Status Summary:"
    echo "  Services Running: $services_up/$services_total"
    echo "  Active Alerts: $active_alerts"
    echo "  Monitoring Infrastructure: $(kubectl get pods -n $NAMESPACE_MONITORING | grep -c Running) components running"
    echo ""
}

# Main validation function
main() {
    echo -e "${GREEN}VerifyWise Production Monitoring Validation${NC}"
    echo "============================================="
    echo "Validating Requirements 8.7 (Alerting) and 8.8 (Dashboards)"
    echo "Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
    echo ""
    
    local total_errors=0
    
    # Run all validations
    validate_prometheus_metrics || total_errors=$((total_errors + $?))
    echo ""
    
    validate_alerting_rules || total_errors=$((total_errors + $?))
    echo ""
    
    validate_monitoring_dashboards || total_errors=$((total_errors + $?))
    echo ""
    
    validate_service_health_monitoring || total_errors=$((total_errors + $?))
    echo ""
    
    validate_database_monitoring || total_errors=$((total_errors + $?))
    echo ""
    
    validate_event_bus_monitoring || total_errors=$((total_errors + $?))
    echo ""
    
    validate_anomaly_detection || total_errors=$((total_errors + $?))
    echo ""
    
    # Display summary
    display_monitoring_summary
    
    # Generate report
    generate_validation_report $total_errors
    
    echo ""
    if [ $total_errors -eq 0 ]; then
        print_success "All monitoring requirements are satisfied! Task 80 validation PASSED."
        echo ""
        print_status "Monitoring URLs:"
        echo "  Grafana: kubectl port-forward -n $NAMESPACE_MONITORING svc/grafana 3000:3000"
        echo "  Prometheus: kubectl port-forward -n $NAMESPACE_MONITORING svc/prometheus 9090:9090"
        echo "  AlertManager: kubectl port-forward -n $NAMESPACE_MONITORING svc/alertmanager 9093:9093"
        exit 0
    else
        print_error "Monitoring validation found $total_errors issues. Task 80 validation FAILED."
        echo ""
        print_status "Please address the issues above and re-run the validation."
        exit 1
    fi
}

# Run main function
main "$@"