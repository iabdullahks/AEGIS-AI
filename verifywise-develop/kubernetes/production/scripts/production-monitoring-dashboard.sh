#!/bin/bash

# Production Monitoring Dashboard Setup Script
# This script sets up comprehensive monitoring dashboards for VerifyWise microservices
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

# Function to create comprehensive Grafana dashboard
create_comprehensive_dashboard() {
    print_status "Creating comprehensive VerifyWise monitoring dashboard..."
    
    cat > /tmp/verifywise-comprehensive-dashboard.json << 'EOF'
{
  "dashboard": {
    "id": null,
    "title": "VerifyWise Production Monitoring",
    "tags": ["verifywise", "production", "microservices"],
    "timezone": "browser",
    "refresh": "30s",
    "time": {
      "from": "now-1h",
      "to": "now"
    },
    "panels": [
      {
        "id": 1,
        "title": "Service Health Overview",
        "type": "stat",
        "gridPos": {"h": 8, "w": 24, "x": 0, "y": 0},
        "targets": [
          {
            "expr": "up{job=\"verifywise-services\"}",
            "legendFormat": "{{service}}",
            "refId": "A"
          }
        ],
        "fieldConfig": {
          "defaults": {
            "color": {
              "mode": "thresholds"
            },
            "thresholds": {
              "steps": [
                {"color": "red", "value": 0},
                {"color": "green", "value": 1}
              ]
            },
            "mappings": [
              {"options": {"0": {"text": "DOWN"}}, "type": "value"},
              {"options": {"1": {"text": "UP"}}, "type": "value"}
            ]
          }
        },
        "options": {
          "reduceOptions": {
            "values": false,
            "calcs": ["lastNotNull"],
            "fields": ""
          },
          "orientation": "auto",
          "textMode": "auto",
          "colorMode": "background"
        }
      },
      {
        "id": 2,
        "title": "Request Rate (req/sec)",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 8},
        "targets": [
          {
            "expr": "sum(rate(http_requests_total{namespace=\"verifywise-prod\"}[5m])) by (service)",
            "legendFormat": "{{service}}",
            "refId": "A"
          }
        ],
        "yAxes": [
          {
            "label": "Requests/sec",
            "min": 0
          }
        ],
        "legend": {
          "show": true,
          "values": true,
          "current": true
        }
      },
      {
        "id": 3,
        "title": "Error Rate (%)",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 8},
        "targets": [
          {
            "expr": "sum(rate(http_requests_total{namespace=\"verifywise-prod\",status=~\"5..\"}[5m])) by (service) / sum(rate(http_requests_total{namespace=\"verifywise-prod\"}[5m])) by (service) * 100",
            "legendFormat": "{{service}}",
            "refId": "A"
          }
        ],
        "yAxes": [
          {
            "label": "Error Rate %",
            "min": 0,
            "max": 100
          }
        ],
        "alert": {
          "conditions": [
            {
              "evaluator": {
                "params": [5],
                "type": "gt"
              },
              "operator": {
                "type": "and"
              },
              "query": {
                "params": ["A", "5m", "now"]
              },
              "reducer": {
                "params": [],
                "type": "avg"
              },
              "type": "query"
            }
          ],
          "executionErrorState": "alerting",
          "for": "5m",
          "frequency": "10s",
          "handler": 1,
          "name": "High Error Rate Alert",
          "noDataState": "no_data",
          "notifications": []
        }
      },
      {
        "id": 4,
        "title": "Response Time P95 (ms)",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 16},
        "targets": [
          {
            "expr": "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{namespace=\"verifywise-prod\"}[5m])) by (service, le)) * 1000",
            "legendFormat": "{{service}}",
            "refId": "A"
          }
        ],
        "yAxes": [
          {
            "label": "Latency (ms)",
            "min": 0
          }
        ],
        "alert": {
          "conditions": [
            {
              "evaluator": {
                "params": [2000],
                "type": "gt"
              },
              "operator": {
                "type": "and"
              },
              "query": {
                "params": ["A", "5m", "now"]
              },
              "reducer": {
                "params": [],
                "type": "avg"
              },
              "type": "query"
            }
          ],
          "executionErrorState": "alerting",
          "for": "5m",
          "frequency": "10s",
          "handler": 1,
          "name": "High Latency Alert",
          "noDataState": "no_data",
          "notifications": []
        }
      },
      {
        "id": 5,
        "title": "CPU Usage (%)",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 16},
        "targets": [
          {
            "expr": "sum(rate(container_cpu_usage_seconds_total{namespace=\"verifywise-prod\"}[5m])) by (pod) * 100",
            "legendFormat": "{{pod}}",
            "refId": "A"
          }
        ],
        "yAxes": [
          {
            "label": "CPU %",
            "min": 0,
            "max": 100
          }
        ]
      },
      {
        "id": 6,
        "title": "Memory Usage (%)",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 24},
        "targets": [
          {
            "expr": "sum(container_memory_working_set_bytes{namespace=\"verifywise-prod\"}) by (pod) / sum(container_spec_memory_limit_bytes{namespace=\"verifywise-prod\"}) by (pod) * 100",
            "legendFormat": "{{pod}}",
            "refId": "A"
          }
        ],
        "yAxes": [
          {
            "label": "Memory %",
            "min": 0,
            "max": 100
          }
        ]
      },
      {
        "id": 7,
        "title": "Database Connections",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 24},
        "targets": [
          {
            "expr": "pg_stat_database_numbackends",
            "legendFormat": "Active Connections",
            "refId": "A"
          },
          {
            "expr": "pg_settings_max_connections",
            "legendFormat": "Max Connections",
            "refId": "B"
          }
        ],
        "yAxes": [
          {
            "label": "Connections",
            "min": 0
          }
        ]
      },
      {
        "id": 8,
        "title": "Event Bus Queue Depth",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 32},
        "targets": [
          {
            "expr": "rabbitmq_queue_messages",
            "legendFormat": "{{queue}}",
            "refId": "A"
          }
        ],
        "yAxes": [
          {
            "label": "Messages",
            "min": 0
          }
        ],
        "alert": {
          "conditions": [
            {
              "evaluator": {
                "params": [10000],
                "type": "gt"
              },
              "operator": {
                "type": "and"
              },
              "query": {
                "params": ["A", "5m", "now"]
              },
              "reducer": {
                "params": [],
                "type": "avg"
              },
              "type": "query"
            }
          ],
          "executionErrorState": "alerting",
          "for": "10m",
          "frequency": "10s",
          "handler": 1,
          "name": "High Queue Depth Alert",
          "noDataState": "no_data",
          "notifications": []
        }
      },
      {
        "id": 9,
        "title": "Event Bus Throughput",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 32},
        "targets": [
          {
            "expr": "rate(rabbitmq_queue_messages_published_total[5m])",
            "legendFormat": "Published/sec",
            "refId": "A"
          },
          {
            "expr": "rate(rabbitmq_queue_messages_delivered_total[5m])",
            "legendFormat": "Consumed/sec",
            "refId": "B"
          }
        ],
        "yAxes": [
          {
            "label": "Messages/sec",
            "min": 0
          }
        ]
      },
      {
        "id": 10,
        "title": "Active Alerts",
        "type": "table",
        "gridPos": {"h": 8, "w": 24, "x": 0, "y": 40},
        "targets": [
          {
            "expr": "ALERTS{alertstate=\"firing\"}",
            "format": "table",
            "refId": "A"
          }
        ],
        "transformations": [
          {
            "id": "organize",
            "options": {
              "excludeByName": {
                "__name__": true,
                "job": true,
                "instance": true
              },
              "indexByName": {},
              "renameByName": {
                "alertname": "Alert",
                "severity": "Severity",
                "service": "Service",
                "Value": "Status"
              }
            }
          }
        ]
      }
    ],
    "templating": {
      "list": [
        {
          "name": "service",
          "type": "query",
          "query": "label_values(up{job=\"verifywise-services\"}, service)",
          "refresh": 1,
          "includeAll": true,
          "multi": true
        }
      ]
    },
    "annotations": {
      "list": [
        {
          "name": "Deployments",
          "datasource": "Prometheus",
          "expr": "increase(kube_deployment_status_replicas{namespace=\"verifywise-prod\"}[1m])",
          "iconColor": "green",
          "enable": true
        }
      ]
    }
  }
}
EOF

    # Apply the dashboard to Grafana
    kubectl create configmap verifywise-comprehensive-dashboard \
        --from-file=/tmp/verifywise-comprehensive-dashboard.json \
        -n $NAMESPACE_MONITORING \
        --dry-run=client -o yaml | kubectl apply -f -
    
    print_success "Comprehensive dashboard created successfully"
}

# Function to create service-specific dashboards
create_service_dashboards() {
    local services=("auth-service" "project-service" "risk-service" "model-service" "policy-service" "evaluation-service" "notification-service" "reporting-service")
    
    for service in "${services[@]}"; do
        print_status "Creating dashboard for $service..."
        
        cat > /tmp/${service}-dashboard.json << EOF
{
  "dashboard": {
    "id": null,
    "title": "VerifyWise ${service^} Monitoring",
    "tags": ["verifywise", "$service", "microservice"],
    "timezone": "browser",
    "refresh": "30s",
    "time": {
      "from": "now-1h",
      "to": "now"
    },
    "panels": [
      {
        "id": 1,
        "title": "$service Health",
        "type": "stat",
        "gridPos": {"h": 4, "w": 6, "x": 0, "y": 0},
        "targets": [
          {
            "expr": "up{service=\"$service\"}",
            "legendFormat": "Health Status"
          }
        ],
        "fieldConfig": {
          "defaults": {
            "color": {"mode": "thresholds"},
            "thresholds": {
              "steps": [
                {"color": "red", "value": 0},
                {"color": "green", "value": 1}
              ]
            },
            "mappings": [
              {"options": {"0": {"text": "DOWN"}}, "type": "value"},
              {"options": {"1": {"text": "UP"}}, "type": "value"}
            ]
          }
        }
      },
      {
        "id": 2,
        "title": "$service Request Rate",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 4},
        "targets": [
          {
            "expr": "sum(rate(http_requests_total{service=\"$service\"}[5m]))",
            "legendFormat": "Requests/sec"
          }
        ]
      },
      {
        "id": 3,
        "title": "$service Error Rate",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 4},
        "targets": [
          {
            "expr": "sum(rate(http_requests_total{service=\"$service\",status=~\"5..\"}[5m])) / sum(rate(http_requests_total{service=\"$service\"}[5m])) * 100",
            "legendFormat": "Error Rate %"
          }
        ]
      },
      {
        "id": 4,
        "title": "$service Response Time",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 12},
        "targets": [
          {
            "expr": "histogram_quantile(0.50, sum(rate(http_request_duration_seconds_bucket{service=\"$service\"}[5m])) by (le)) * 1000",
            "legendFormat": "P50"
          },
          {
            "expr": "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{service=\"$service\"}[5m])) by (le)) * 1000",
            "legendFormat": "P95"
          },
          {
            "expr": "histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket{service=\"$service\"}[5m])) by (le)) * 1000",
            "legendFormat": "P99"
          }
        ]
      },
      {
        "id": 5,
        "title": "$service Resource Usage",
        "type": "graph",
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 12},
        "targets": [
          {
            "expr": "sum(rate(container_cpu_usage_seconds_total{pod=~\"$service-.*\"}[5m])) * 100",
            "legendFormat": "CPU %"
          },
          {
            "expr": "sum(container_memory_working_set_bytes{pod=~\"$service-.*\"}) / sum(container_spec_memory_limit_bytes{pod=~\"$service-.*\"}) * 100",
            "legendFormat": "Memory %"
          }
        ]
      }
    ]
  }
}
EOF

        kubectl create configmap ${service}-dashboard \
            --from-file=/tmp/${service}-dashboard.json \
            -n $NAMESPACE_MONITORING \
            --dry-run=client -o yaml | kubectl apply -f -
        
        print_success "Dashboard for $service created successfully"
    done
}

# Function to setup alerting rules
setup_alerting_rules() {
    print_status "Setting up comprehensive alerting rules..."
    
    cat > /tmp/verifywise-alert-rules.yaml << 'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: verifywise-alert-rules
  namespace: verifywise-monitoring
  labels:
    app: prometheus
data:
  verifywise-alerts.yml: |
    groups:
      - name: verifywise_production_alerts
        interval: 30s
        rules:
          # Critical service down alert
          - alert: ServiceDown
            expr: up{job="verifywise-services"} == 0
            for: 2m
            labels:
              severity: critical
              team: platform
              service: "{{ $labels.service }}"
            annotations:
              summary: "VerifyWise service {{ $labels.service }} is down"
              description: "Service {{ $labels.service }} has been down for more than 2 minutes"
              runbook_url: "https://runbooks.verifywise.ai/service-down"
              dashboard_url: "https://grafana.verifywise.ai/d/verifywise-overview"

          # High error rate alert
          - alert: HighErrorRate
            expr: |
              (
                sum(rate(http_requests_total{namespace="verifywise-prod",status=~"5.."}[5m])) by (service)
                /
                sum(rate(http_requests_total{namespace="verifywise-prod"}[5m])) by (service)
              ) > 0.05
            for: 5m
            labels:
              severity: critical
              team: platform
              service: "{{ $labels.service }}"
            annotations:
              summary: "High error rate in {{ $labels.service }}"
              description: "Service {{ $labels.service }} has error rate above 5% (current: {{ $value | humanizePercentage }})"
              runbook_url: "https://runbooks.verifywise.ai/high-error-rate"

          # High latency alert
          - alert: HighLatency
            expr: |
              histogram_quantile(0.95, 
                sum(rate(http_request_duration_seconds_bucket{namespace="verifywise-prod"}[5m])) by (service, le)
              ) > 2
            for: 5m
            labels:
              severity: warning
              team: platform
              service: "{{ $labels.service }}"
            annotations:
              summary: "High latency in {{ $labels.service }}"
              description: "Service {{ $labels.service }} p95 latency is above 2s (current: {{ $value }}s)"
              runbook_url: "https://runbooks.verifywise.ai/high-latency"

          # Database connection pool alert
          - alert: DatabaseConnectionPoolHigh
            expr: |
              (
                pg_stat_database_numbackends / pg_settings_max_connections
              ) > 0.8
            for: 5m
            labels:
              severity: warning
              team: platform
            annotations:
              summary: "Database connection pool usage is high"
              description: "Database connection pool usage is above 80% (current: {{ $value | humanizePercentage }})"
              runbook_url: "https://runbooks.verifywise.ai/db-pool-high"

          # Event bus queue depth alert
          - alert: EventBusQueueDepthHigh
            expr: rabbitmq_queue_messages > 5000
            for: 10m
            labels:
              severity: warning
              team: platform
            annotations:
              summary: "High queue depth in {{ $labels.queue }}"
              description: "Queue {{ $labels.queue }} has {{ $value }} messages"
              runbook_url: "https://runbooks.verifywise.ai/queue-depth"

          # Memory usage alert
          - alert: HighMemoryUsage
            expr: |
              (
                sum(container_memory_working_set_bytes{namespace="verifywise-prod"}) by (pod)
                /
                sum(container_spec_memory_limit_bytes{namespace="verifywise-prod"}) by (pod)
              ) > 0.85
            for: 10m
            labels:
              severity: warning
              team: platform
            annotations:
              summary: "High memory usage in {{ $labels.pod }}"
              description: "Pod {{ $labels.pod }} is using more than 85% of its memory limit"
              runbook_url: "https://runbooks.verifywise.ai/high-memory"

          # CPU usage alert
          - alert: HighCPUUsage
            expr: |
              sum(rate(container_cpu_usage_seconds_total{namespace="verifywise-prod"}[5m])) by (pod) > 0.8
            for: 10m
            labels:
              severity: warning
              team: platform
            annotations:
              summary: "High CPU usage in {{ $labels.pod }}"
              description: "Pod {{ $labels.pod }} is using more than 80% CPU"
              runbook_url: "https://runbooks.verifywise.ai/high-cpu"

          # Authentication failure rate alert
          - alert: HighAuthFailureRate
            expr: |
              sum(rate(auth_login_failures_total[5m])) > 10
            for: 5m
            labels:
              severity: warning
              team: security
            annotations:
              summary: "High authentication failure rate"
              description: "Authentication failure rate is {{ $value }} failures per second"
              runbook_url: "https://runbooks.verifywise.ai/auth-failures"

          # Disk space alert
          - alert: DiskSpaceRunningOut
            expr: |
              (
                node_filesystem_avail_bytes{mountpoint="/"}
                /
                node_filesystem_size_bytes{mountpoint="/"}
              ) < 0.15
            for: 5m
            labels:
              severity: critical
              team: platform
            annotations:
              summary: "Disk space running out on {{ $labels.instance }}"
              description: "Node {{ $labels.instance }} has less than 15% disk space remaining"
              runbook_url: "https://runbooks.verifywise.ai/disk-space"

          # Pod restart alert
          - alert: PodRestartingFrequently
            expr: |
              increase(kube_pod_container_status_restarts_total{namespace="verifywise-prod"}[1h]) > 3
            for: 5m
            labels:
              severity: warning
              team: platform
            annotations:
              summary: "Pod {{ $labels.pod }} is restarting frequently"
              description: "Pod {{ $labels.pod }} has restarted {{ $value }} times in the last hour"
              runbook_url: "https://runbooks.verifywise.ai/pod-restarts"
EOF

    kubectl apply -f /tmp/verifywise-alert-rules.yaml
    print_success "Alerting rules configured successfully"
}

# Function to create monitoring health check
create_monitoring_health_check() {
    print_status "Creating monitoring health check script..."
    
    cat > /tmp/monitoring-health-check.sh << 'EOF'
#!/bin/bash

# Monitoring Health Check Script
# Validates that all monitoring components are working correctly

set -e

NAMESPACE_MONITORING="verifywise-monitoring"
NAMESPACE_PROD="verifywise-prod"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

print_status() { echo -e "${YELLOW}[CHECK]${NC} $1"; }
print_success() { echo -e "${GREEN}[PASS]${NC} $1"; }
print_error() { echo -e "${RED}[FAIL]${NC} $1"; }

check_prometheus() {
    print_status "Checking Prometheus..."
    if kubectl get pods -n $NAMESPACE_MONITORING -l app=prometheus | grep -q Running; then
        print_success "Prometheus is running"
        
        # Check if Prometheus can scrape metrics
        if kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
           promtool query instant "up" &>/dev/null; then
            print_success "Prometheus is scraping metrics"
        else
            print_error "Prometheus cannot scrape metrics"
            return 1
        fi
    else
        print_error "Prometheus is not running"
        return 1
    fi
}

check_grafana() {
    print_status "Checking Grafana..."
    if kubectl get pods -n $NAMESPACE_MONITORING -l app=grafana | grep -q Running; then
        print_success "Grafana is running"
    else
        print_error "Grafana is not running"
        return 1
    fi
}

check_alertmanager() {
    print_status "Checking AlertManager..."
    if kubectl get pods -n $NAMESPACE_MONITORING -l app=alertmanager | grep -q Running; then
        print_success "AlertManager is running"
    else
        print_error "AlertManager is not running"
        return 1
    fi
}

check_service_metrics() {
    print_status "Checking service metrics availability..."
    local services=("auth-service" "project-service" "risk-service" "model-service" "policy-service" "evaluation-service" "notification-service" "reporting-service")
    
    for service in "${services[@]}"; do
        if kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- \
           promtool query instant "up{service=\"$service\"}" 2>/dev/null | grep -q "1"; then
            print_success "$service metrics available"
        else
            print_error "$service metrics not available"
        fi
    done
}

main() {
    echo "VerifyWise Monitoring Health Check"
    echo "=================================="
    
    local failed_checks=0
    
    check_prometheus || failed_checks=$((failed_checks + 1))
    check_grafana || failed_checks=$((failed_checks + 1))
    check_alertmanager || failed_checks=$((failed_checks + 1))
    check_service_metrics || failed_checks=$((failed_checks + 1))
    
    echo ""
    if [ $failed_checks -eq 0 ]; then
        print_success "All monitoring components are healthy"
        exit 0
    else
        print_error "$failed_checks monitoring components have issues"
        exit 1
    fi
}

main "$@"
EOF

    chmod +x /tmp/monitoring-health-check.sh
    kubectl create configmap monitoring-health-check \
        --from-file=/tmp/monitoring-health-check.sh \
        -n $NAMESPACE_MONITORING \
        --dry-run=client -o yaml | kubectl apply -f -
    
    print_success "Monitoring health check script created"
}

# Function to display monitoring URLs
display_monitoring_urls() {
    print_status "Retrieving monitoring dashboard URLs..."
    
    # Get service endpoints
    local grafana_service=$(kubectl get service grafana -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                           kubectl get service grafana -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                           echo "grafana.$NAMESPACE_MONITORING.svc.cluster.local")
    
    local prometheus_service=$(kubectl get service prometheus -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                              kubectl get service prometheus -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                              echo "prometheus.$NAMESPACE_MONITORING.svc.cluster.local")
    
    local alertmanager_service=$(kubectl get service alertmanager -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || \
                                kubectl get service alertmanager -n $NAMESPACE_MONITORING -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || \
                                echo "alertmanager.$NAMESPACE_MONITORING.svc.cluster.local")
    
    echo ""
    print_success "Monitoring Dashboard URLs:"
    echo "  Grafana: http://$grafana_service:3000"
    echo "  Prometheus: http://$prometheus_service:9090"
    echo "  AlertManager: http://$alertmanager_service:9093"
    echo ""
    print_success "Available Dashboards:"
    echo "  - VerifyWise Production Overview"
    echo "  - Individual Service Dashboards"
    echo "  - Infrastructure Monitoring"
    echo "  - Alert Status Dashboard"
    echo ""
}

# Main function
main() {
    echo -e "${GREEN}VerifyWise Production Monitoring Dashboard Setup${NC}"
    echo "================================================="
    echo ""
    
    # Check if monitoring namespace exists
    if ! kubectl get namespace $NAMESPACE_MONITORING &>/dev/null; then
        print_error "Monitoring namespace $NAMESPACE_MONITORING does not exist"
        exit 1
    fi
    
    # Setup monitoring components
    create_comprehensive_dashboard
    create_service_dashboards
    setup_alerting_rules
    create_monitoring_health_check
    
    # Display URLs
    display_monitoring_urls
    
    print_success "Production monitoring dashboard setup completed successfully!"
    echo ""
    print_status "Next steps:"
    echo "1. Access Grafana dashboard to view monitoring data"
    echo "2. Configure alert notification channels (Slack, email, PagerDuty)"
    echo "3. Run monitoring health check: kubectl exec -n $NAMESPACE_MONITORING deployment/prometheus -- /monitoring-health-check.sh"
    echo "4. Set up automated monitoring reports"
}

# Run main function
main "$@"