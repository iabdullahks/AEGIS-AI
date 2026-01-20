#!/bin/bash

# Production Deployment Script for VerifyWise Microservices
# This script deploys the complete VerifyWise microservices architecture to production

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

# Function to check if kubectl is available and configured
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    if ! command -v kubectl &> /dev/null; then
        print_error "kubectl is not installed or not in PATH"
        exit 1
    fi
    
    if ! kubectl cluster-info &> /dev/null; then
        print_error "kubectl is not configured or cluster is not accessible"
        exit 1
    fi
    
    if ! command -v helm &> /dev/null; then
        print_error "helm is not installed or not in PATH"
        exit 1
    fi
    
    print_success "Prerequisites check passed"
}

# Function to create namespaces and RBAC
deploy_namespaces() {
    print_status "Deploying namespaces and RBAC..."
    
    kubectl apply -f ../namespaces/production-namespaces.yaml
    kubectl apply -f ../namespaces/rbac.yaml
    
    # Wait for namespaces to be ready
    kubectl wait --for=condition=Active namespace/$NAMESPACE_PROD --timeout=60s
    kubectl wait --for=condition=Active namespace/$NAMESPACE_INFRA --timeout=60s
    kubectl wait --for=condition=Active namespace/$NAMESPACE_DATA --timeout=60s
    kubectl wait --for=condition=Active namespace/$NAMESPACE_MONITORING --timeout=60s
    
    print_success "Namespaces and RBAC deployed"
}

# Function to deploy external secrets operator
deploy_external_secrets() {
    print_status "Deploying External Secrets Operator..."
    
    # Add external-secrets helm repo
    helm repo add external-secrets https://charts.external-secrets.io
    helm repo update
    
    # Install external-secrets operator
    helm upgrade --install external-secrets external-secrets/external-secrets \
        --namespace external-secrets-system \
        --create-namespace \
        --set installCRDs=true \
        --wait
    
    # Deploy external secrets configuration
    kubectl apply -f ../secrets/external-secrets.yaml
    
    print_success "External Secrets Operator deployed"
}

# Function to deploy databases
deploy_databases() {
    print_status "Deploying databases..."
    
    # Deploy PostgreSQL operator
    kubectl apply -f https://raw.githubusercontent.com/cloudnative-pg/cloudnative-pg/release-1.20/releases/cnpg-1.20.0.yaml
    
    # Wait for operator to be ready
    kubectl wait --for=condition=Available deployment/cnpg-controller-manager \
        -n cnpg-system --timeout=300s
    
    # Deploy PostgreSQL cluster
    kubectl apply -f ../databases/postgresql-cluster.yaml
    
    # Deploy Redis operator
    helm repo add spotahome https://spotahome.github.io/redis-operator
    helm repo update
    
    helm upgrade --install redis-operator spotahome/redis-operator \
        --namespace $NAMESPACE_DATA \
        --wait
    
    # Deploy Redis cluster
    kubectl apply -f ../databases/redis-cluster.yaml
    
    # Wait for databases to be ready
    print_status "Waiting for databases to be ready..."
    kubectl wait --for=condition=Ready cluster/postgres-cluster \
        -n $NAMESPACE_DATA --timeout=600s
    
    print_success "Databases deployed"
}

# Function to deploy infrastructure services
deploy_infrastructure() {
    print_status "Deploying infrastructure services..."
    
    # Deploy API Gateway (Kong)
    kubectl apply -f ../infrastructure/api-gateway-production.yaml
    
    # Deploy Event Bus (RabbitMQ)
    kubectl apply -f ../infrastructure/event-bus-production.yaml
    
    # Wait for infrastructure to be ready
    print_status "Waiting for infrastructure services to be ready..."
    kubectl wait --for=condition=Available deployment/kong \
        -n $NAMESPACE_INFRA --timeout=300s
    kubectl wait --for=condition=Ready statefulset/rabbitmq \
        -n $NAMESPACE_INFRA --timeout=300s
    
    print_success "Infrastructure services deployed"
}

# Function to deploy microservices
deploy_microservices() {
    print_status "Deploying microservices..."
    
    # Deploy services in dependency order
    local services=(
        "auth-service"
        "project-service"
        "risk-service"
        "model-service"
        "policy-service"
        "evaluation-service"
        "notification-service"
        "reporting-service"
    )
    
    for service in "${services[@]}"; do
        print_status "Deploying $service..."
        
        if [ -f "../services/${service}-production.yaml" ]; then
            kubectl apply -f "../services/${service}-production.yaml"
            
            # Wait for deployment to be ready
            kubectl wait --for=condition=Available deployment/$service \
                -n $NAMESPACE_PROD --timeout=300s
            
            print_success "$service deployed successfully"
        else
            print_warning "Production manifest for $service not found, skipping..."
        fi
    done
    
    print_success "All microservices deployed"
}

# Function to deploy monitoring
deploy_monitoring() {
    print_status "Deploying monitoring stack..."
    
    # Deploy Prometheus
    kubectl apply -f ../monitoring/prometheus-production.yaml
    
    # Deploy Grafana
    kubectl apply -f ../monitoring/grafana-production.yaml
    
    # Deploy AlertManager
    kubectl apply -f ../monitoring/alertmanager-production.yaml
    
    # Deploy Jaeger
    kubectl apply -f ../monitoring/jaeger-production.yaml
    
    # Wait for monitoring services to be ready
    print_status "Waiting for monitoring services to be ready..."
    kubectl wait --for=condition=Ready statefulset/prometheus \
        -n $NAMESPACE_MONITORING --timeout=300s
    
    print_success "Monitoring stack deployed"
}

# Function to deploy backup system
deploy_backup() {
    print_status "Deploying backup system..."
    
    kubectl apply -f ../backup/backup-strategy.yaml
    
    print_success "Backup system deployed"
}

# Function to configure ingress
deploy_ingress() {
    print_status "Deploying ingress configuration..."
    
    if [ -f "../ingress/production-ingress.yaml" ]; then
        kubectl apply -f ../ingress/production-ingress.yaml
        print_success "Ingress configuration deployed"
    else
        print_warning "Ingress configuration not found, skipping..."
    fi
}

# Function to run post-deployment checks
run_health_checks() {
    print_status "Running health checks..."
    
    # Check all deployments are ready
    local namespaces=($NAMESPACE_PROD $NAMESPACE_INFRA $NAMESPACE_DATA $NAMESPACE_MONITORING)
    
    for ns in "${namespaces[@]}"; do
        print_status "Checking deployments in namespace: $ns"
        
        if ! kubectl get deployments -n $ns -o jsonpath='{.items[*].status.conditions[?(@.type=="Available")].status}' | grep -q "False"; then
            print_success "All deployments in $ns are ready"
        else
            print_warning "Some deployments in $ns may not be ready"
            kubectl get deployments -n $ns
        fi
    done
    
    # Check services are accessible
    print_status "Checking service endpoints..."
    
    # Test API Gateway
    if kubectl get service kong-proxy -n $NAMESPACE_INFRA &> /dev/null; then
        print_success "API Gateway service is available"
    else
        print_error "API Gateway service is not available"
    fi
    
    # Test database connectivity
    if kubectl get service postgres-service -n $NAMESPACE_DATA &> /dev/null; then
        print_success "PostgreSQL service is available"
    else
        print_error "PostgreSQL service is not available"
    fi
    
    print_success "Health checks completed"
}

# Function to display deployment summary
show_deployment_summary() {
    print_status "Deployment Summary"
    echo "===================="
    
    echo -e "\n${BLUE}Namespaces:${NC}"
    kubectl get namespaces | grep verifywise
    
    echo -e "\n${BLUE}Services in $NAMESPACE_PROD:${NC}"
    kubectl get services -n $NAMESPACE_PROD
    
    echo -e "\n${BLUE}Deployments in $NAMESPACE_PROD:${NC}"
    kubectl get deployments -n $NAMESPACE_PROD
    
    echo -e "\n${BLUE}Infrastructure Services:${NC}"
    kubectl get services -n $NAMESPACE_INFRA
    
    echo -e "\n${BLUE}Database Services:${NC}"
    kubectl get services -n $NAMESPACE_DATA
    
    echo -e "\n${BLUE}Monitoring Services:${NC}"
    kubectl get services -n $NAMESPACE_MONITORING
    
    echo -e "\n${GREEN}Deployment completed successfully!${NC}"
    echo -e "\n${YELLOW}Next steps:${NC}"
    echo "1. Configure DNS to point to the load balancer"
    echo "2. Update external secrets with production values"
    echo "3. Run smoke tests to verify functionality"
    echo "4. Monitor the deployment using Grafana dashboards"
}

# Main deployment function
main() {
    echo -e "${GREEN}Starting VerifyWise Production Deployment${NC}"
    echo "=========================================="
    
    # Check if user wants to proceed
    read -p "This will deploy VerifyWise to production. Are you sure? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_warning "Deployment cancelled by user"
        exit 0
    fi
    
    # Run deployment steps
    check_prerequisites
    deploy_namespaces
    deploy_external_secrets
    deploy_databases
    deploy_infrastructure
    deploy_microservices
    deploy_monitoring
    deploy_backup
    deploy_ingress
    run_health_checks
    show_deployment_summary
}

# Handle script arguments
case "${1:-}" in
    "namespaces")
        deploy_namespaces
        ;;
    "secrets")
        deploy_external_secrets
        ;;
    "databases")
        deploy_databases
        ;;
    "infrastructure")
        deploy_infrastructure
        ;;
    "services")
        deploy_microservices
        ;;
    "monitoring")
        deploy_monitoring
        ;;
    "backup")
        deploy_backup
        ;;
    "ingress")
        deploy_ingress
        ;;
    "health")
        run_health_checks
        ;;
    "")
        main
        ;;
    *)
        echo "Usage: $0 [namespaces|secrets|databases|infrastructure|services|monitoring|backup|ingress|health]"
        echo "  Run without arguments to deploy everything"
        exit 1
        ;;
esac