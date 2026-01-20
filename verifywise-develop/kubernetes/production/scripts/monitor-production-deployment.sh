#!/bin/bash

# Production Deployment Monitoring Script for VerifyWise Microservices
# This script monitors service health, metrics, error rates, latency, event bus throughput, and database performance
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
NAMESPACE_PROD="verifywise-prod"
NAMESPACE_INFRA="verifywise-infra"
NAMESPACE_DATA="verifywise-data"
NAMESPACE_MONITORING="verifywise-monitoring"

# Monitoring thresholds
ERROR_RATE_THRESHOLD=5.0      # 5% error rate threshold
LATENCY_THRESHOLD=2000        # 2 second latency threshold (ms)
CPU_THRESHOLD=80              # 80% CPU usage threshold
MEMORY_THRESHOLD=85           # 85% memory usage threshold
DISK_THRESHOLD=90             # 90% disk usage threshold
QUEUE_DEPTH_THRESHOLD=10000   # Event bus queue depth threshold
DB_CONNECTION_THRESHOLD=90    # 90% database connection pool threshold

# Services to monitor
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

# Monitoring interval (seconds)
MONITORING_INTERVAL=30
CONTINUOUS_MODE=false
ALERT_MODE=false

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

# Function to check if monitoring infrastructure is available
check_monitoring_infrastructure() {
    print_status "Checking monitoring infrastructure..."
    
    # Check if Prometheus is available
    if ! kubectl get deployment prometheus -n $NAMESPACE_MONITORING &> /dev/null; then
        print_error "Prometheus is not available in namespace $NAMESPACE_MONITORING"
        return 1
    fi
    
    # Check if Grafana is available
    if ! kubectl get deployment grafana -n $NAMESPACE_MONITORING &> /dev/null; then
        print_warning "Grafana is not available in namespace $NAMESPACE_MONITORING"
    fi
    
    # Check if AlertManager is available
    if ! kubectl get deployment alertmanager -n $NAMESPACE_MONITORING &> /dev/null; then
        print_warning "AlertManager is not available in namespace $NAMESPACE_MONITORING"
    fi
    
    print_success "Monitoring infrastructure check completed"
    return 0
}

# Function to get service health metrics from Prometheus
get_service_metrics() {
    local service_name=$1
    local namespace=$2
    
    # Get error rate (percentage of 5xx responses)
    local error_rate=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rate(http_requests_total{service=\"$service_name\",namespace=\"$namespace\",code=~\"5..\"}[5m]) / rate(http_requests_total{service=\"$service_name\",namespace=\"$namespace\"}[5m]) * 100" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    # Get average latency (95th percentile in milliseconds)
    local latency=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket{service=\"$service_name\",namespace=\"$namespace\"}[5m])) * 1000" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    # Get request rate (requests per second)
    local request_rate=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rate(http_requests_total{service=\"$service_name\",namespace=\"$namespace\"}[5m])" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    # Get CPU usage percentage
    local cpu_usage=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rate(container_cpu_usage_seconds_total{namespace=\"$namespace\",pod=~\"$service_name-.*\"}[5m]) * 100" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    # Get memory usage percentage
    local memory_usage=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "container_memory_working_set_bytes{namespace=\"$namespace\",pod=~\"$service_name-.*\"} / container_spec_memory_limit_bytes{namespace=\"$namespace\",pod=~\"$service_name-.*\"} * 100" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    echo "$error_rate,$latency,$request_rate,$cpu_usage,$memory_usage"
}

# Function to get database performance metrics
get_database_metrics() {
    print_status "Collecting database performance metrics..."
    
    # PostgreSQL metrics
    local db_connections=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "pg_stat_database_numbackends" 2>/dev/null | \
        grep -oP '\d+' | head -1 || echo "0")
    
    local db_max_connections=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "pg_settings_max_connections" 2>/dev/null | \
        grep -oP '\d+' | head -1 || echo "100")
    
    local db_connection_usage=0
    if [ "$db_max_connections" -gt 0 ]; then
        db_connection_usage=$(echo "scale=2; $db_connections * 100 / $db_max_connections" | bc -l 2>/dev/null || echo "0")
    fi
    
    # Database query performance
    local avg_query_time=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "pg_stat_database_blk_read_time / pg_stat_database_blks_read" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    print_metric "Database Connections: $db_connections/$db_max_connections (${db_connection_usage}%)"
    print_metric "Average Query Time: ${avg_query_time}ms"
    
    # Check connection pool threshold
    if (( $(echo "$db_connection_usage > $DB_CONNECTION_THRESHOLD" | bc -l) )); then
        print_error "Database connection pool usage is above threshold: ${db_connection_usage}% > ${DB_CONNECTION_THRESHOLD}%"
        if [ "$ALERT_MODE" = true ]; then
            send_alert "Database Connection Pool Alert" "Connection pool usage is ${db_connection_usage}%, above threshold of ${DB_CONNECTION_THRESHOLD}%"
        fi
    fi
    
    echo "$db_connections,$db_max_connections,$db_connection_usage,$avg_query_time"
}

# Function to get event bus throughput metrics
get_event_bus_metrics() {
    print_status "Collecting event bus throughput metrics..."
    
    # RabbitMQ metrics
    local queue_depth=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rabbitmq_queue_messages" 2>/dev/null | \
        grep -oP '\d+' | head -1 || echo "0")
    
    local message_rate=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rate(rabbitmq_queue_messages_published_total[5m])" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    local consumer_rate=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "rate(rabbitmq_queue_messages_delivered_total[5m])" 2>/dev/null | \
        grep -oP '\d+\.\d+' | head -1 || echo "0")
    
    print_metric "Event Bus Queue Depth: $queue_depth messages"
    print_metric "Message Publish Rate: ${message_rate} msg/sec"
    print_metric "Message Consume Rate: ${consumer_rate} msg/sec"
    
    # Check queue depth threshold
    if [ "$queue_depth" -gt "$QUEUE_DEPTH_THRESHOLD" ]; then
        print_error "Event bus queue depth is above threshold: $queue_depth > $QUEUE_DEPTH_THRESHOLD"
        if [ "$ALERT_MODE" = true ]; then
            send_alert "Event Bus Queue Alert" "Queue depth is $queue_depth messages, above threshold of $QUEUE_DEPTH_THRESHOLD"
        fi
    fi
    
    echo "$queue_depth,$message_rate,$consumer_rate"
}

# Function to monitor individual service
monitor_service() {
    local service_name=$1
    local namespace=$2
    
    print_status "Monitoring $service_name..."
    
    # Check if service is running
    if ! kubectl get deployment $service_name -n $namespace &> /dev/null; then
        print_error "Service $service_name not found in namespace $namespace"
        return 1
    fi
    
    # Check deployment status
    local ready_replicas=$(kubectl get deployment $service_name -n $namespace -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
    local desired_replicas=$(kubectl get deployment $service_name -n $namespace -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "1")
    
    if [ "$ready_replicas" != "$desired_replicas" ]; then
        print_warning "$service_name: $ready_replicas/$desired_replicas replicas ready"
    else
        print_success "$service_name: $ready_replicas/$desired_replicas replicas ready"
    fi
    
    # Get service metrics
    local metrics=$(get_service_metrics $service_name $namespace)
    local error_rate=$(echo $metrics | cut -d',' -f1)
    local latency=$(echo $metrics | cut -d',' -f2)
    local request_rate=$(echo $metrics | cut -d',' -f3)
    local cpu_usage=$(echo $metrics | cut -d',' -f4)
    local memory_usage=$(echo $metrics | cut -d',' -f5)
    
    # Display metrics
    print_metric "$service_name Error Rate: ${error_rate}%"
    print_metric "$service_name Latency (p95): ${latency}ms"
    print_metric "$service_name Request Rate: ${request_rate} req/sec"
    print_metric "$service_name CPU Usage: ${cpu_usage}%"
    print_metric "$service_name Memory Usage: ${memory_usage}%"
    
    # Check thresholds and generate alerts
    local alerts_triggered=0
    
    if (( $(echo "$error_rate > $ERROR_RATE_THRESHOLD" | bc -l) )); then
        print_error "$service_name error rate is above threshold: ${error_rate}% > ${ERROR_RATE_THRESHOLD}%"
        alerts_triggered=$((alerts_triggered + 1))
        if [ "$ALERT_MODE" = true ]; then
            send_alert "$service_name High Error Rate" "Error rate is ${error_rate}%, above threshold of ${ERROR_RATE_THRESHOLD}%"
        fi
    fi
    
    if (( $(echo "$latency > $LATENCY_THRESHOLD" | bc -l) )); then
        print_error "$service_name latency is above threshold: ${latency}ms > ${LATENCY_THRESHOLD}ms"
        alerts_triggered=$((alerts_triggered + 1))
        if [ "$ALERT_MODE" = true ]; then
            send_alert "$service_name High Latency" "P95 latency is ${latency}ms, above threshold of ${LATENCY_THRESHOLD}ms"
        fi
    fi
    
    if (( $(echo "$cpu_usage > $CPU_THRESHOLD" | bc -l) )); then
        print_warning "$service_name CPU usage is above threshold: ${cpu_usage}% > ${CPU_THRESHOLD}%"
        if [ "$ALERT_MODE" = true ]; then
            send_alert "$service_name High CPU Usage" "CPU usage is ${cpu_usage}%, above threshold of ${CPU_THRESHOLD}%"
        fi
    fi
    
    if (( $(echo "$memory_usage > $MEMORY_THRESHOLD" | bc -l) )); then
        print_warning "$service_name memory usage is above threshold: ${memory_usage}% > ${MEMORY_THRESHOLD}%"
        if [ "$ALERT_MODE" = true ]; then
            send_alert "$service_name High Memory Usage" "Memory usage is ${memory_usage}%, above threshold of ${MEMORY_THRESHOLD}%"
        fi
    fi
    
    return $alerts_triggered
}

# Function to send alerts (placeholder for integration with AlertManager)
send_alert() {
    local alert_title="$1"
    local alert_message="$2"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    print_error "ALERT [$timestamp]: $alert_title - $alert_message"
    
    # Log alert to file
    echo "[$timestamp] ALERT: $alert_title - $alert_message" >> /tmp/verifywise-alerts.log
    
    # In a real implementation, this would integrate with:
    # - AlertManager webhook
    # - Slack notifications
    # - Email notifications
    # - PagerDuty integration
}

# Function to monitor all services
monitor_all_services() {
    local total_alerts=0
    
    print_status "Starting comprehensive service monitoring..."
    echo "=========================================="
    
    # Monitor each microservice
    for service in "${SERVICES[@]}"; do
        monitor_service $service $NAMESPACE_PROD
        local service_alerts=$?
        total_alerts=$((total_alerts + service_alerts))
        echo ""
    done
    
    # Monitor infrastructure components
    print_status "Monitoring infrastructure components..."
    
    # Monitor database performance
    get_database_metrics > /dev/null
    
    # Monitor event bus throughput
    get_event_bus_metrics > /dev/null
    
    echo "=========================================="
    
    if [ $total_alerts -eq 0 ]; then
        print_success "All services are healthy - no alerts triggered"
    else
        print_warning "Total alerts triggered: $total_alerts"
    fi
    
    return $total_alerts
}

# Function to generate monitoring dashboard URL
generate_dashboard_urls() {
    print_status "Generating monitoring dashboard URLs..."
    
    # Get Grafana service details
    local grafana_service=$(kubectl get service grafana -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                           kubectl get service grafana -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                           echo "grafana.$NAMESPACE_MONITORING.svc.cluster.local")
    
    local grafana_port=$(kubectl get service grafana -n $NAMESPACE_MONITORING -o jsonpath='{.spec.ports[0].port}' 2>/dev/null || echo "3000")
    
    echo ""
    print_success "Monitoring Dashboard URLs:"
    echo "  Grafana: http://$grafana_service:$grafana_port"
    echo "  VerifyWise Overview Dashboard: http://$grafana_service:$grafana_port/d/verifywise-overview"
    
    # Get Prometheus service details
    local prometheus_service=$(kubectl get service prometheus -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                              kubectl get service prometheus -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                              echo "prometheus.$NAMESPACE_MONITORING.svc.cluster.local")
    
    local prometheus_port=$(kubectl get service prometheus -n $NAMESPACE_MONITORING -o jsonpath='{.spec.ports[0].port}' 2>/dev/null || echo "9090")
    
    echo "  Prometheus: http://$prometheus_service:$prometheus_port"
    
    # Get AlertManager service details
    local alertmanager_service=$(kubectl get service alertmanager -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                                kubectl get service alertmanager -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                                echo "alertmanager.$NAMESPACE_MONITORING.svc.cluster.local")
    
    local alertmanager_port=$(kubectl get service alertmanager -n $NAMESPACE_MONITORING -o jsonpath='{.spec.ports[0].port}' 2>/dev/null || echo "9093")
    
    echo "  AlertManager: http://$alertmanager_service:$alertmanager_port"
    echo ""
}

# Function to run continuous monitoring
run_continuous_monitoring() {
    print_status "Starting continuous monitoring mode (interval: ${MONITORING_INTERVAL}s)"
    print_status "Press Ctrl+C to stop monitoring"
    
    # Set up signal handler for graceful shutdown
    trap 'print_status "Stopping continuous monitoring..."; exit 0' INT TERM
    
    while true; do
        local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
        echo ""
        echo "=========================================="
        echo "Monitoring Cycle: $timestamp"
        echo "=========================================="
        
        monitor_all_services
        
        print_status "Waiting ${MONITORING_INTERVAL} seconds until next monitoring cycle..."
        sleep $MONITORING_INTERVAL
    done
}

# Function to display help
show_help() {
    echo "VerifyWise Production Deployment Monitoring Script"
    echo ""
    echo "Usage: $0 [OPTIONS] [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  monitor          Run one-time monitoring check (default)"
    echo "  continuous       Run continuous monitoring"
    echo "  service <name>   Monitor specific service"
    echo "  database         Monitor database performance only"
    echo "  eventbus         Monitor event bus throughput only"
    echo "  dashboards       Show monitoring dashboard URLs"
    echo "  help             Show this help message"
    echo ""
    echo "Options:"
    echo "  --interval <sec> Set monitoring interval for continuous mode (default: 30)"
    echo "  --alerts         Enable alert notifications"
    echo "  --error-threshold <percent>   Set error rate threshold (default: 5.0)"
    echo "  --latency-threshold <ms>      Set latency threshold (default: 2000)"
    echo ""
    echo "Examples:"
    echo "  $0                           # Run one-time monitoring check"
    echo "  $0 continuous --interval 60  # Run continuous monitoring every 60 seconds"
    echo "  $0 service auth-service      # Monitor only auth-service"
    echo "  $0 --alerts monitor          # Run monitoring with alerts enabled"
    echo ""
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --interval)
            MONITORING_INTERVAL="$2"
            shift 2
            ;;
        --alerts)
            ALERT_MODE=true
            shift
            ;;
        --error-threshold)
            ERROR_RATE_THRESHOLD="$2"
            shift 2
            ;;
        --latency-threshold)
            LATENCY_THRESHOLD="$2"
            shift 2
            ;;
        continuous)
            CONTINUOUS_MODE=true
            shift
            ;;
        service)
            if [ -n "$2" ]; then
                SERVICE_NAME="$2"
                shift 2
            else
                print_error "Service name required"
                exit 1
            fi
            ;;
        database)
            DATABASE_ONLY=true
            shift
            ;;
        eventbus)
            EVENTBUS_ONLY=true
            shift
            ;;
        dashboards)
            DASHBOARDS_ONLY=true
            shift
            ;;
        monitor)
            # Default action, just consume the argument
            shift
            ;;
        help|--help|-h)
            show_help
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# Main execution
main() {
    echo -e "${GREEN}VerifyWise Production Deployment Monitoring${NC}"
    echo "============================================="
    echo "Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
    echo "Monitoring Interval: ${MONITORING_INTERVAL}s"
    echo "Alert Mode: $ALERT_MODE"
    echo "Error Rate Threshold: ${ERROR_RATE_THRESHOLD}%"
    echo "Latency Threshold: ${LATENCY_THRESHOLD}ms"
    echo ""
    
    # Check monitoring infrastructure
    if ! check_monitoring_infrastructure; then
        print_error "Monitoring infrastructure is not available. Please deploy monitoring stack first."
        exit 1
    fi
    
    # Execute based on mode
    if [ "$DASHBOARDS_ONLY" = true ]; then
        generate_dashboard_urls
    elif [ "$DATABASE_ONLY" = true ]; then
        get_database_metrics > /dev/null
    elif [ "$EVENTBUS_ONLY" = true ]; then
        get_event_bus_metrics > /dev/null
    elif [ -n "$SERVICE_NAME" ]; then
        monitor_service "$SERVICE_NAME" "$NAMESPACE_PROD"
    elif [ "$CONTINUOUS_MODE" = true ]; then
        run_continuous_monitoring
    else
        # Default: run one-time monitoring
        monitor_all_services
        echo ""
        generate_dashboard_urls
    fi
}

# Run main function
main "$@"