#!/bin/bash

# Deploy Monitoring and Observability Infrastructure
# This script deploys Prometheus, Grafana, Jaeger, Loki, and Promtail

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$SCRIPT_DIR/../infrastructure"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deploying Monitoring Infrastructure${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Function to check if kubectl is available
check_kubectl() {
    if ! command -v kubectl &> /dev/null; then
        echo -e "${RED}Error: kubectl is not installed${NC}"
        exit 1
    fi
}

# Function to check if cluster is accessible
check_cluster() {
    if ! kubectl cluster-info &> /dev/null; then
        echo -e "${RED}Error: Cannot connect to Kubernetes cluster${NC}"
        exit 1
    fi
    echo -e "${GREEN}✓ Connected to Kubernetes cluster${NC}"
}

# Function to deploy a component
deploy_component() {
    local component=$1
    local file=$2
    
    echo -e "${YELLOW}Deploying $component...${NC}"
    kubectl apply -f "$INFRA_DIR/$file"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ $component deployed successfully${NC}"
    else
        echo -e "${RED}✗ Failed to deploy $component${NC}"
        exit 1
    fi
    echo ""
}

# Function to wait for deployment
wait_for_deployment() {
    local namespace=$1
    local app=$2
    local timeout=${3:-300}
    
    echo -e "${YELLOW}Waiting for $app to be ready...${NC}"
    kubectl wait --for=condition=ready pod -l app=$app -n $namespace --timeout=${timeout}s
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ $app is ready${NC}"
    else
        echo -e "${RED}✗ $app failed to become ready${NC}"
        echo -e "${YELLOW}Checking pod status:${NC}"
        kubectl get pods -n $namespace -l app=$app
        echo -e "${YELLOW}Checking pod logs:${NC}"
        kubectl logs -n $namespace -l app=$app --tail=50
        exit 1
    fi
    echo ""
}

# Function to display access information
display_access_info() {
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}Monitoring Stack Deployed Successfully!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo -e "${YELLOW}Access the monitoring UIs:${NC}"
    echo ""
    echo -e "${GREEN}Prometheus:${NC}"
    echo "  kubectl port-forward -n monitoring svc/prometheus 9090:9090"
    echo "  Then open: http://localhost:9090"
    echo ""
    echo -e "${GREEN}Grafana:${NC}"
    echo "  kubectl port-forward -n monitoring svc/grafana 3000:3000"
    echo "  Then open: http://localhost:3000"
    echo "  Default credentials: admin/admin"
    echo ""
    echo -e "${GREEN}Jaeger:${NC}"
    echo "  kubectl port-forward -n monitoring svc/jaeger-query 16686:16686"
    echo "  Then open: http://localhost:16686"
    echo ""
    echo -e "${YELLOW}Check component status:${NC}"
    echo "  kubectl get pods -n monitoring"
    echo ""
    echo -e "${YELLOW}View logs:${NC}"
    echo "  kubectl logs -n monitoring -l app=prometheus"
    echo "  kubectl logs -n monitoring -l app=grafana"
    echo "  kubectl logs -n monitoring -l app=jaeger"
    echo "  kubectl logs -n monitoring -l app=loki"
    echo "  kubectl logs -n monitoring -l app=promtail"
    echo ""
}

# Main deployment flow
main() {
    echo "Starting monitoring infrastructure deployment..."
    echo ""
    
    # Pre-flight checks
    check_kubectl
    check_cluster
    echo ""
    
    # Deploy monitoring namespace
    deploy_component "Monitoring Namespace" "monitoring-namespace.yaml"
    
    # Deploy Prometheus
    deploy_component "Prometheus" "prometheus-setup.yaml"
    wait_for_deployment "monitoring" "prometheus" 300
    
    # Deploy Grafana
    deploy_component "Grafana" "grafana-setup.yaml"
    wait_for_deployment "monitoring" "grafana" 300
    
    # Deploy Jaeger
    deploy_component "Jaeger" "jaeger-setup.yaml"
    wait_for_deployment "monitoring" "jaeger" 300
    
    # Deploy Loki
    deploy_component "Loki" "loki-setup.yaml"
    wait_for_deployment "monitoring" "loki" 300
    
    # Deploy Promtail
    deploy_component "Promtail" "promtail-setup.yaml"
    # Promtail is a DaemonSet, so we wait for at least one pod
    echo -e "${YELLOW}Waiting for Promtail DaemonSet...${NC}"
    sleep 10
    kubectl get pods -n monitoring -l app=promtail
    echo -e "${GREEN}✓ Promtail DaemonSet deployed${NC}"
    echo ""
    
    # Display access information
    display_access_info
}

# Run main function
main
