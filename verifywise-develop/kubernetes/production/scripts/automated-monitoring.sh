#!/bin/bash

# Automated Production Monitoring Script
# This script provides automated monitoring with intelligent alerting and reporting
# Requirements: 8.7, 8.8

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE_MONITORING="verifywise-monitoring"
NAMESPACE_PROD="verifywise-prod"
NAMESPACE_INFRA="verifywise-infra"
NAMESPACE_DATA="verifywise-data"

# Monitoring configuration
MONITORING_INTERVAL=60  # seconds
ALERT_COOLDOWN=300     # 5 minutes cooldown between same alerts
REPORT_INTERVAL=3600   # 1 hour between reports
LOG_RETENTION_DAYS=7

# Thresholds
ERROR_RATE_THRESHOLD=5.0
LATENCY_THRESHOLD=2000
CPU_THRESHOLD=80
MEMORY_THRESHOLD=85
DISK_THRESHOLD=90
QUEUE_DEPTH_THRESHOLD=10000
DB_CONNECTION_THRESHOLD=90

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

# Global variables
SCRIPT_DIR="/tmp/verifywise-monitoring"
LOG_FILE="$SCRIPT_DIR/monitoring.log"
ALERT_STATE_FILE="$SCRIPT_DIR/alert_state.json"
METRICS_CACHE_FILE="$SCRIPT_DIR/metrics_cache.json"
PID_FILE="$SCRIPT_DIR/monitoring.pid"

# Function to print colored output
print_status() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${BLUE}[$timestamp INFO]${NC} $1" | tee -a "$LOG_FILE"
}

print_success() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${GREEN}[$timestamp SUCCESS]${NC} $1" | tee -a "$LOG_FILE"
}

print_warning() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${YELLOW}[$timestamp WARNING]${NC} $1" | tee -a "$LOG_FILE"
}

print_error() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${RED}[$timestamp ERROR]${NC} $1" | tee -a "$LOG_FILE"
}

print_metric() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${CYAN}[$timestamp METRIC]${NC} $1" | tee -a "$LOG_FILE"
}

print_alert() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${PURPLE}[$timestamp ALERT]${NC} $1" | tee -a "$LOG_FILE"
}

# Function to initialize monitoring environment
initialize_monitoring() {
    print_status "Initializing automated monitoring environment..."
    
    # Create monitoring directory
    mkdir -p "$SCRIPT_DIR"
    
    # Initialize log file
    if [ ! -f "$LOG_FILE" ]; then
        touch "$LOG_FILE"
    fi
    
    # Initialize alert state file
    if [ ! -f "$ALERT_STATE_FILE" ]; then
        echo '{}' > "$ALERT_STATE_FILE"
    fi
    
    # Initialize metrics cache
    if [ ! -f "$METRICS_CACHE_FILE" ]; then
        echo '{}' > "$METRICS_CACHE_FILE"
    fi
    
    # Check if monitoring is already running
    if [ -f "$PID_FILE" ]; then
        local existing_pid=$(cat "$PID_FILE")
        if ps -p "$existing_pid" > /dev/null 2>&1; then
            print_error "Monitoring is already running with PID $existing_pid"
            exit 1
        else
            print_warning "Removing stale PID file"
            rm -f "$PID_FILE"
        fi
    fi
    
    # Write current PID
    echo $$ > "$PID_FILE"
    
    print_success "Monitoring environment initialized"
}

# Function to cleanup on exit
cleanup() {
    print_status "Shutting down automated monitoring..."
    
    # Remove PID file
    if [ -f "$PID_FILE" ]; then
        rm -f "$PID_FILE"
    fi
    
    # Cleanup old logs
    find "$SCRIPT_DIR" -name "*.log" -mtime +$LOG_RETENTION_DAYS -delete 2>/dev/null || true
    
    print_success "Monitoring shutdown complete"
    exit 0
}

# Set up signal handlers
trap cleanup INT TERM EXIT

# Function to get Prometheus metric
get_prometheus_metric() {
    local query="$1"
    local default_value="${2:-0}"
    
    local result=$(kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
        promtool query instant "$query" 2>/dev/null | \
        grep -oP '\d+(\.\d+)?' | head -1 || echo "$default_value")
    
    echo "$result"
}

# Function to collect comprehensive metrics
collect_metrics() {
    local timestamp=$(date '+%s')
    local metrics_json="{"
    
    print_status "Collecting comprehensive metrics..."
    
    # Service health metrics
    for service in "${SERVICES[@]}"; do
        local service_up=$(get_prometheus_metric "up{service=\"$service\"}" "0")
        local error_rate=$(get_prometheus_metric "sum(rate(http_requests_total{service=\"$service\",status=~\"5..\"}[5m])) / sum(rate(http_requests_total{service=\"$service\"}[5m])) * 100" "0")
        local latency=$(get_prometheus_metric "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{service=\"$service\"}[5m])) by (le)) * 1000" "0")
        local request_rate=$(get_prometheus_metric "sum(rate(http_requests_total{service=\"$service\"}[5m]))" "0")
        local cpu_usage=$(get_prometheus_metric "sum(rate(container_cpu_usage_seconds_total{pod=~\"$service-.*\"}[5m])) * 100" "0")
        local memory_usage=$(get_prometheus_metric "sum(container_memory_working_set_bytes{pod=~\"$service-.*\"}) / sum(container_spec_memory_limit_bytes{pod=~\"$service-.*\"}) * 100" "0")
        
        metrics_json+="\n  \"$service\": {"
        metrics_json+="\n    \"up\": $service_up,"
        metrics_json+="\n    \"error_rate\": $error_rate,"
        metrics_json+="\n    \"latency_p95\": $latency,"
        metrics_json+="\n    \"request_rate\": $request_rate,"
        metrics_json+="\n    \"cpu_usage\": $cpu_usage,"
        metrics_json+="\n    \"memory_usage\": $memory_usage"
        metrics_json+="\n  },"
    done
    
    # Infrastructure metrics
    local db_connections=$(get_prometheus_metric "pg_stat_database_numbackends" "0")
    local db_max_connections=$(get_prometheus_metric "pg_settings_max_connections" "100")
    local db_connection_usage=$(echo "scale=2; $db_connections * 100 / $db_max_connections" | bc -l 2>/dev/null || echo "0")
    local queue_depth=$(get_prometheus_metric "rabbitmq_queue_messages" "0")
    local message_publish_rate=$(get_prometheus_metric "rate(rabbitmq_queue_messages_published_total[5m])" "0")
    local message_consume_rate=$(get_prometheus_metric "rate(rabbitmq_queue_messages_delivered_total[5m])" "0")
    
    metrics_json+="\n  \"infrastructure\": {"
    metrics_json+="\n    \"db_connections\": $db_connections,"
    metrics_json+="\n    \"db_max_connections\": $db_max_connections,"
    metrics_json+="\n    \"db_connection_usage\": $db_connection_usage,"
    metrics_json+="\n    \"queue_depth\": $queue_depth,"
    metrics_json+="\n    \"message_publish_rate\": $message_publish_rate,"
    metrics_json+="\n    \"message_consume_rate\": $message_consume_rate"
    metrics_json+="\n  },"
    
    metrics_json+="\n  \"timestamp\": $timestamp"
    metrics_json+="\n}"
    
    # Cache metrics
    echo -e "$metrics_json" > "$METRICS_CACHE_FILE"
    
    print_success "Metrics collection completed"
}

# Function to check alert conditions
check_alert_conditions() {
    print_status "Checking alert conditions..."
    
    local alerts_triggered=0
    local current_time=$(date '+%s')
    
    # Read current alert state
    local alert_state=$(cat "$ALERT_STATE_FILE" 2>/dev/null || echo '{}')
    
    # Check service-specific alerts
    for service in "${SERVICES[@]}"; do
        local service_up=$(jq -r ".$service.up // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        local error_rate=$(jq -r ".$service.error_rate // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        local latency=$(jq -r ".$service.latency_p95 // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        local cpu_usage=$(jq -r ".$service.cpu_usage // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        local memory_usage=$(jq -r ".$service.memory_usage // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        
        # Service down alert
        if [ "$service_up" = "0" ]; then
            if should_send_alert "service_down_$service" "$current_time"; then
                send_alert "CRITICAL" "Service Down" "$service is down" "$service"
                alerts_triggered=$((alerts_triggered + 1))
                update_alert_state "service_down_$service" "$current_time"
            fi
        fi
        
        # High error rate alert
        if (( $(echo "$error_rate > $ERROR_RATE_THRESHOLD" | bc -l) )); then
            if should_send_alert "high_error_rate_$service" "$current_time"; then
                send_alert "CRITICAL" "High Error Rate" "$service error rate is ${error_rate}%" "$service"
                alerts_triggered=$((alerts_triggered + 1))
                update_alert_state "high_error_rate_$service" "$current_time"
            fi
        fi
        
        # High latency alert
        if (( $(echo "$latency > $LATENCY_THRESHOLD" | bc -l) )); then
            if should_send_alert "high_latency_$service" "$current_time"; then
                send_alert "WARNING" "High Latency" "$service P95 latency is ${latency}ms" "$service"
                alerts_triggered=$((alerts_triggered + 1))
                update_alert_state "high_latency_$service" "$current_time"
            fi
        fi
        
        # High CPU usage alert
        if (( $(echo "$cpu_usage > $CPU_THRESHOLD" | bc -l) )); then
            if should_send_alert "high_cpu_$service" "$current_time"; then
                send_alert "WARNING" "High CPU Usage" "$service CPU usage is ${cpu_usage}%" "$service"
                alerts_triggered=$((alerts_triggered + 1))
                update_alert_state "high_cpu_$service" "$current_time"
            fi
        fi
        
        # High memory usage alert
        if (( $(echo "$memory_usage > $MEMORY_THRESHOLD" | bc -l) )); then
            if should_send_alert "high_memory_$service" "$current_time"; then
                send_alert "WARNING" "High Memory Usage" "$service memory usage is ${memory_usage}%" "$service"
                alerts_triggered=$((alerts_triggered + 1))
                update_alert_state "high_memory_$service" "$current_time"
            fi
        fi
    done
    
    # Check infrastructure alerts
    local db_connection_usage=$(jq -r ".infrastructure.db_connection_usage // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
    local queue_depth=$(jq -r ".infrastructure.queue_depth // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
    
    # Database connection pool alert
    if (( $(echo "$db_connection_usage > $DB_CONNECTION_THRESHOLD" | bc -l) )); then
        if should_send_alert "high_db_connections" "$current_time"; then
            send_alert "WARNING" "High Database Connections" "Database connection usage is ${db_connection_usage}%" "infrastructure"
            alerts_triggered=$((alerts_triggered + 1))
            update_alert_state "high_db_connections" "$current_time"
        fi
    fi
    
    # Event bus queue depth alert
    if [ "$queue_depth" -gt "$QUEUE_DEPTH_THRESHOLD" ]; then
        if should_send_alert "high_queue_depth" "$current_time"; then
            send_alert "WARNING" "High Queue Depth" "Event bus queue depth is $queue_depth messages" "infrastructure"
            alerts_triggered=$((alerts_triggered + 1))
            update_alert_state "high_queue_depth" "$current_time"
        fi
    fi
    
    if [ $alerts_triggered -eq 0 ]; then
        print_success "No alerts triggered - all systems healthy"
    else
        print_warning "$alerts_triggered alerts triggered"
    fi
    
    return $alerts_triggered
}

# Function to check if alert should be sent (respects cooldown)
should_send_alert() {
    local alert_key="$1"
    local current_time="$2"
    
    local last_sent=$(echo "$alert_state" | jq -r ".$alert_key // 0" 2>/dev/null || echo "0")
    local time_diff=$((current_time - last_sent))
    
    if [ $time_diff -gt $ALERT_COOLDOWN ]; then
        return 0  # Should send alert
    else
        return 1  # Still in cooldown
    fi
}

# Function to update alert state
update_alert_state() {
    local alert_key="$1"
    local timestamp="$2"
    
    local updated_state=$(echo "$alert_state" | jq ".$alert_key = $timestamp" 2>/dev/null || echo "{\"$alert_key\": $timestamp}")
    echo "$updated_state" > "$ALERT_STATE_FILE"
    alert_state="$updated_state"
}

# Function to send alert
send_alert() {
    local severity="$1"
    local title="$2"
    local message="$3"
    local component="$4"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    print_alert "[$severity] $title: $message (Component: $component)"
    
    # Log alert to structured format
    local alert_json="{\"timestamp\": \"$timestamp\", \"severity\": \"$severity\", \"title\": \"$title\", \"message\": \"$message\", \"component\": \"$component\"}"
    echo "$alert_json" >> "$SCRIPT_DIR/alerts.log"
    
    # In a real implementation, this would integrate with:
    # - Slack webhook
    # - Email notifications
    # - PagerDuty
    # - Microsoft Teams
    # - Custom webhook endpoints
    
    # Example webhook call (commented out):
    # curl -X POST -H "Content-Type: application/json" \
    #      -d "$alert_json" \
    #      "$WEBHOOK_URL" || true
}

# Function to generate monitoring report
generate_monitoring_report() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    local report_file="$SCRIPT_DIR/monitoring-report-$(date '+%Y%m%d-%H%M%S').json"
    
    print_status "Generating monitoring report..."
    
    # Calculate service availability
    local total_services=${#SERVICES[@]}
    local healthy_services=0
    
    for service in "${SERVICES[@]}"; do
        local service_up=$(jq -r ".$service.up // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        if [ "$service_up" = "1" ]; then
            healthy_services=$((healthy_services + 1))
        fi
    done
    
    local availability=$(echo "scale=2; $healthy_services * 100 / $total_services" | bc -l)
    
    # Count recent alerts
    local recent_alerts=$(tail -n 100 "$SCRIPT_DIR/alerts.log" 2>/dev/null | wc -l || echo "0")
    
    # Generate report
    cat > "$report_file" << EOF
{
  "timestamp": "$timestamp",
  "report_type": "monitoring_summary",
  "system_health": {
    "overall_availability": "$availability%",
    "healthy_services": $healthy_services,
    "total_services": $total_services,
    "recent_alerts": $recent_alerts
  },
  "service_metrics": $(cat "$METRICS_CACHE_FILE" | jq '.'),
  "infrastructure_status": {
    "prometheus": "$(kubectl get pods -n $NAMESPACE_MONITORING -l app=prometheus --no-headers | grep -c Running || echo 0)",
    "grafana": "$(kubectl get pods -n $NAMESPACE_MONITORING -l app=grafana --no-headers | grep -c Running || echo 0)",
    "alertmanager": "$(kubectl get pods -n $NAMESPACE_MONITORING -l app=alertmanager --no-headers | grep -c Running || echo 0)"
  },
  "recommendations": [
    $([ "$availability" != "100.00" ] && echo "\"Investigate unhealthy services\"," || echo "")
    $([ "$recent_alerts" -gt 10 ] && echo "\"Review alert frequency and thresholds\"," || echo "")
    "\"Continue monitoring system performance\""
  ]
}
EOF

    print_success "Monitoring report generated: $report_file"
    
    # Display summary
    print_metric "System Availability: $availability%"
    print_metric "Healthy Services: $healthy_services/$total_services"
    print_metric "Recent Alerts: $recent_alerts"
}

# Function to display real-time dashboard
display_dashboard() {
    clear
    echo -e "${GREEN}VerifyWise Production Monitoring Dashboard${NC}"
    echo "=========================================="
    echo "Last Updated: $(date '+%Y-%m-%d %H:%M:%S')"
    echo ""
    
    # Service status
    echo -e "${BLUE}Service Status:${NC}"
    for service in "${SERVICES[@]}"; do
        local service_up=$(jq -r ".$service.up // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        local error_rate=$(jq -r ".$service.error_rate // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        local latency=$(jq -r ".$service.latency_p95 // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
        
        local status_color="${RED}"
        local status_text="DOWN"
        if [ "$service_up" = "1" ]; then
            status_color="${GREEN}"
            status_text="UP"
        fi
        
        printf "  %-20s %s%-4s%s  Error: %5.1f%%  Latency: %6.0fms\n" \
               "$service" "$status_color" "$status_text" "$NC" "$error_rate" "$latency"
    done
    
    echo ""
    
    # Infrastructure status
    echo -e "${BLUE}Infrastructure Status:${NC}"
    local db_connections=$(jq -r ".infrastructure.db_connections // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
    local db_max_connections=$(jq -r ".infrastructure.db_max_connections // 100" "$METRICS_CACHE_FILE" 2>/dev/null || echo "100")
    local queue_depth=$(jq -r ".infrastructure.queue_depth // 0" "$METRICS_CACHE_FILE" 2>/dev/null || echo "0")
    
    printf "  Database Connections: %s/%s\n" "$db_connections" "$db_max_connections"
    printf "  Event Bus Queue Depth: %s messages\n" "$queue_depth"
    
    echo ""
    
    # Recent alerts
    echo -e "${BLUE}Recent Alerts (Last 5):${NC}"
    if [ -f "$SCRIPT_DIR/alerts.log" ]; then
        tail -n 5 "$SCRIPT_DIR/alerts.log" 2>/dev/null | while read -r alert; do
            local severity=$(echo "$alert" | jq -r '.severity // "UNKNOWN"' 2>/dev/null || echo "UNKNOWN")
            local title=$(echo "$alert" | jq -r '.title // "Unknown Alert"' 2>/dev/null || echo "Unknown Alert")
            local timestamp=$(echo "$alert" | jq -r '.timestamp // "Unknown Time"' 2>/dev/null || echo "Unknown Time")
            
            local color="${YELLOW}"
            if [ "$severity" = "CRITICAL" ]; then
                color="${RED}"
            fi
            
            printf "  %s[%s]%s %s - %s\n" "$color" "$severity" "$NC" "$timestamp" "$title"
        done
    else
        echo "  No recent alerts"
    fi
    
    echo ""
    echo "Press Ctrl+C to stop monitoring"
}

# Main monitoring loop
run_monitoring_loop() {
    print_status "Starting automated monitoring loop..."
    print_status "Monitoring interval: ${MONITORING_INTERVAL}s"
    print_status "Alert cooldown: ${ALERT_COOLDOWN}s"
    print_status "Report interval: ${REPORT_INTERVAL}s"
    
    local last_report_time=0
    local cycle_count=0
    
    while true; do
        local current_time=$(date '+%s')
        cycle_count=$((cycle_count + 1))
        
        # Collect metrics
        collect_metrics
        
        # Check alerts
        check_alert_conditions
        
        # Generate periodic reports
        if [ $((current_time - last_report_time)) -gt $REPORT_INTERVAL ]; then
            generate_monitoring_report
            last_report_time=$current_time
        fi
        
        # Display dashboard
        display_dashboard
        
        # Wait for next cycle
        sleep $MONITORING_INTERVAL
    done
}

# Function to show help
show_help() {
    echo "VerifyWise Automated Production Monitoring"
    echo ""
    echo "Usage: $0 [OPTIONS] [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  start            Start automated monitoring (default)"
    echo "  status           Show current monitoring status"
    echo "  report           Generate monitoring report"
    echo "  stop             Stop running monitoring"
    echo "  help             Show this help message"
    echo ""
    echo "Options:"
    echo "  --interval <sec>     Set monitoring interval (default: 60)"
    echo "  --alert-cooldown <sec>  Set alert cooldown (default: 300)"
    echo "  --report-interval <sec> Set report interval (default: 3600)"
    echo ""
    echo "Examples:"
    echo "  $0                       # Start monitoring with defaults"
    echo "  $0 --interval 30 start   # Start with 30s interval"
    echo "  $0 report               # Generate one-time report"
    echo "  $0 status               # Show current status"
    echo ""
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --interval)
            MONITORING_INTERVAL="$2"
            shift 2
            ;;
        --alert-cooldown)
            ALERT_COOLDOWN="$2"
            shift 2
            ;;
        --report-interval)
            REPORT_INTERVAL="$2"
            shift 2
            ;;
        start)
            COMMAND="start"
            shift
            ;;
        status)
            COMMAND="status"
            shift
            ;;
        report)
            COMMAND="report"
            shift
            ;;
        stop)
            COMMAND="stop"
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

# Set default command
COMMAND="${COMMAND:-start}"

# Main execution
main() {
    case $COMMAND in
        start)
            initialize_monitoring
            run_monitoring_loop
            ;;
        status)
            if [ -f "$METRICS_CACHE_FILE" ]; then
                display_dashboard
            else
                print_error "No monitoring data available. Start monitoring first."
                exit 1
            fi
            ;;
        report)
            if [ -f "$METRICS_CACHE_FILE" ]; then
                generate_monitoring_report
            else
                print_error "No monitoring data available. Start monitoring first."
                exit 1
            fi
            ;;
        stop)
            if [ -f "$PID_FILE" ]; then
                local pid=$(cat "$PID_FILE")
                if ps -p "$pid" > /dev/null 2>&1; then
                    kill "$pid"
                    print_success "Monitoring stopped (PID: $pid)"
                else
                    print_warning "Monitoring process not found"
                    rm -f "$PID_FILE"
                fi
            else
                print_warning "No monitoring process found"
            fi
            ;;
        *)
            print_error "Unknown command: $COMMAND"
            show_help
            exit 1
            ;;
    esac
}

# Check dependencies
if ! command -v jq &> /dev/null; then
    print_error "jq is required but not installed. Please install jq."
    exit 1
fi

if ! command -v bc &> /dev/null; then
    print_error "bc is required but not installed. Please install bc."
    exit 1
fi

# Run main function
main "$@"