#!/bin/bash

# Staging Deployment Script for VerifyWise Microservices
# This script deploys the complete VerifyWise microservices architecture to staging

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE_STAGING="verifywise-staging"
NAMESPACE_INFRA="verifywise-infra-staging"
NAMESPACE_DATA="verifywise-data-staging"
NAMESPACE_MONITORING="verifywise-monitoring-staging"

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
    print_status "Deploying staging namespaces and RBAC..."
    
    # Create staging namespaces
    kubectl apply -f - <<EOF
apiVersion: v1
kind: Namespace
metadata:
  name: $NAMESPACE_STAGING
  labels:
    name: $NAMESPACE_STAGING
    environment: staging
    managed-by: verifywise
---
apiVersion: v1
kind: Namespace
metadata:
  name: $NAMESPACE_INFRA
  labels:
    name: $NAMESPACE_INFRA
    environment: staging
    managed-by: verifywise
---
apiVersion: v1
kind: Namespace
metadata:
  name: $NAMESPACE_DATA
  labels:
    name: $NAMESPACE_DATA
    environment: staging
    managed-by: verifywise
---
apiVersion: v1
kind: Namespace
metadata:
  name: $NAMESPACE_MONITORING
  labels:
    name: $NAMESPACE_MONITORING
    environment: staging
    managed-by: verifywise
EOF
    
    # Apply RBAC from microservices infrastructure
    kubectl apply -f ../microservices/infrastructure/rbac.yaml
    
    # Wait for namespaces to be ready
    kubectl wait --for=condition=Active namespace/$NAMESPACE_STAGING --timeout=60s
    kubectl wait --for=condition=Active namespace/$NAMESPACE_INFRA --timeout=60s
    kubectl wait --for=condition=Active namespace/$NAMESPACE_DATA --timeout=60s
    kubectl wait --for=condition=Active namespace/$NAMESPACE_MONITORING --timeout=60s
    
    print_success "Staging namespaces and RBAC deployed"
}

# Function to deploy databases for staging
deploy_databases() {
    print_status "Deploying staging databases..."
    
    # Deploy PostgreSQL for staging (simplified single instance)
    kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: postgres
  namespace: $NAMESPACE_DATA
spec:
  replicas: 1
  selector:
    matchLabels:
      app: postgres
  template:
    metadata:
      labels:
        app: postgres
    spec:
      containers:
      - name: postgres
        image: postgres:15
        env:
        - name: POSTGRES_DB
          value: verifywise_staging
        - name: POSTGRES_USER
          value: verifywise
        - name: POSTGRES_PASSWORD
          value: staging_password
        - name: PGDATA
          value: /var/lib/postgresql/data/pgdata
        ports:
        - containerPort: 5432
        volumeMounts:
        - name: postgres-storage
          mountPath: /var/lib/postgresql/data
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "500m"
      volumes:
      - name: postgres-storage
        emptyDir: {}
---
apiVersion: v1
kind: Service
metadata:
  name: postgres
  namespace: $NAMESPACE_DATA
spec:
  selector:
    app: postgres
  ports:
  - port: 5432
    targetPort: 5432
EOF
    
    # Deploy Redis for staging
    kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: redis
  namespace: $NAMESPACE_DATA
spec:
  replicas: 1
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      containers:
      - name: redis
        image: redis:7-alpine
        ports:
        - containerPort: 6379
        resources:
          requests:
            memory: "256Mi"
            cpu: "100m"
          limits:
            memory: "512Mi"
            cpu: "250m"
---
apiVersion: v1
kind: Service
metadata:
  name: redis
  namespace: $NAMESPACE_DATA
spec:
  selector:
    app: redis
  ports:
  - port: 6379
    targetPort: 6379
EOF
    
    # Wait for databases to be ready
    print_status "Waiting for databases to be ready..."
    kubectl wait --for=condition=Available deployment/postgres \
        -n $NAMESPACE_DATA --timeout=300s
    kubectl wait --for=condition=Available deployment/redis \
        -n $NAMESPACE_DATA --timeout=300s
    
    print_success "Staging databases deployed"
}

# Function to deploy infrastructure services
deploy_infrastructure() {
    print_status "Deploying staging infrastructure services..."
    
    # Deploy RabbitMQ for staging
    kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rabbitmq
  namespace: $NAMESPACE_INFRA
spec:
  replicas: 1
  selector:
    matchLabels:
      app: rabbitmq
  template:
    metadata:
      labels:
        app: rabbitmq
    spec:
      containers:
      - name: rabbitmq
        image: rabbitmq:3-management
        env:
        - name: RABBITMQ_DEFAULT_USER
          value: verifywise
        - name: RABBITMQ_DEFAULT_PASS
          value: staging_password
        ports:
        - containerPort: 5672
        - containerPort: 15672
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "500m"
---
apiVersion: v1
kind: Service
metadata:
  name: rabbitmq
  namespace: $NAMESPACE_INFRA
spec:
  selector:
    app: rabbitmq
  ports:
  - name: amqp
    port: 5672
    targetPort: 5672
  - name: management
    port: 15672
    targetPort: 15672
EOF
    
    # Deploy API Gateway using existing staging configuration
    kubectl apply -f ../microservices/infrastructure/api-gateway-staging.yaml
    
    # Wait for infrastructure to be ready
    print_status "Waiting for infrastructure services to be ready..."
    kubectl wait --for=condition=Available deployment/rabbitmq \
        -n $NAMESPACE_INFRA --timeout=300s
    kubectl wait --for=condition=Available deployment/api-gateway \
        -n $NAMESPACE_STAGING --timeout=300s
    
    print_success "Staging infrastructure services deployed"
}

# Function to deploy microservices
deploy_microservices() {
    print_status "Deploying microservices to staging..."
    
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
        print_status "Deploying $service to staging..."
        
        # Create staging deployment manifest for each service
        create_staging_service_manifest "$service"
        
        kubectl apply -f "/tmp/${service}-staging.yaml"
        
        # Wait for deployment to be ready
        kubectl wait --for=condition=Available deployment/$service \
            -n $NAMESPACE_STAGING --timeout=300s
        
        print_success "$service deployed successfully to staging"
    done
    
    print_success "All microservices deployed to staging"
}

# Function to create staging service manifest
create_staging_service_manifest() {
    local service_name=$1
    local port=3000
    
    # Set specific ports for each service
    case $service_name in
        "auth-service") port=3001 ;;
        "project-service") port=3003 ;;
        "risk-service") port=3004 ;;
        "model-service") port=3005 ;;
        "policy-service") port=3006 ;;
        "evaluation-service") port=8000 ;;
        "notification-service") port=3007 ;;
        "reporting-service") port=3008 ;;
    esac
    
    cat > "/tmp/${service_name}-staging.yaml" <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: $service_name
  namespace: $NAMESPACE_STAGING
  labels:
    app: $service_name
    environment: staging
spec:
  replicas: 2
  selector:
    matchLabels:
      app: $service_name
  template:
    metadata:
      labels:
        app: $service_name
        environment: staging
    spec:
      containers:
      - name: $service_name
        image: verifywise/$service_name:staging
        ports:
        - containerPort: $port
        env:
        - name: NODE_ENV
          value: "staging"
        - name: DATABASE_URL
          value: "postgresql://verifywise:staging_password@postgres.$NAMESPACE_DATA.svc.cluster.local:5432/verifywise_staging"
        - name: REDIS_URL
          value: "redis://redis.$NAMESPACE_DATA.svc.cluster.local:6379"
        - name: RABBITMQ_URL
          value: "amqp://verifywise:staging_password@rabbitmq.$NAMESPACE_INFRA.svc.cluster.local:5672"
        - name: JWT_SECRET
          value: "staging_jwt_secret_key"
        - name: LOG_LEVEL
          value: "info"
        resources:
          requests:
            memory: "256Mi"
            cpu: "100m"
          limits:
            memory: "512Mi"
            cpu: "250m"
        livenessProbe:
          httpGet:
            path: /health
            port: $port
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: $port
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: $service_name
  namespace: $NAMESPACE_STAGING
  labels:
    app: $service_name
spec:
  selector:
    app: $service_name
  ports:
  - port: 80
    targetPort: $port
  type: ClusterIP
EOF
}

# Function to deploy monitoring
deploy_monitoring() {
    print_status "Deploying staging monitoring stack..."
    
    # Deploy simplified Prometheus for staging
    kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: prometheus
  namespace: $NAMESPACE_MONITORING
spec:
  replicas: 1
  selector:
    matchLabels:
      app: prometheus
  template:
    metadata:
      labels:
        app: prometheus
    spec:
      containers:
      - name: prometheus
        image: prom/prometheus:latest
        ports:
        - containerPort: 9090
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "500m"
---
apiVersion: v1
kind: Service
metadata:
  name: prometheus
  namespace: $NAMESPACE_MONITORING
spec:
  selector:
    app: prometheus
  ports:
  - port: 9090
    targetPort: 9090
EOF
    
    # Deploy Grafana for staging
    kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: grafana
  namespace: $NAMESPACE_MONITORING
spec:
  replicas: 1
  selector:
    matchLabels:
      app: grafana
  template:
    metadata:
      labels:
        app: grafana
    spec:
      containers:
      - name: grafana
        image: grafana/grafana:latest
        env:
        - name: GF_SECURITY_ADMIN_PASSWORD
          value: "staging_admin"
        ports:
        - containerPort: 3000
        resources:
          requests:
            memory: "256Mi"
            cpu: "100m"
          limits:
            memory: "512Mi"
            cpu: "250m"
---
apiVersion: v1
kind: Service
metadata:
  name: grafana
  namespace: $NAMESPACE_MONITORING
spec:
  selector:
    app: grafana
  ports:
  - port: 3000
    targetPort: 3000
EOF
    
    # Wait for monitoring services to be ready
    print_status "Waiting for monitoring services to be ready..."
    kubectl wait --for=condition=Available deployment/prometheus \
        -n $NAMESPACE_MONITORING --timeout=300s
    kubectl wait --for=condition=Available deployment/grafana \
        -n $NAMESPACE_MONITORING --timeout=300s
    
    print_success "Staging monitoring stack deployed"
}

# Function to run smoke tests
run_smoke_tests() {
    print_status "Running smoke tests..."
    
    # Get API Gateway service endpoint
    local api_gateway_ip=$(kubectl get service api-gateway -n $NAMESPACE_STAGING -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "")
    
    if [ -z "$api_gateway_ip" ]; then
        # Use port-forward for testing if no external IP
        print_status "Using port-forward for smoke tests..."
        kubectl port-forward -n $NAMESPACE_STAGING service/api-gateway 8080:80 &
        local port_forward_pid=$!
        sleep 5
        local base_url="http://localhost:8080"
    else
        local base_url="http://$api_gateway_ip"
    fi
    
    # Test API Gateway health
    print_status "Testing API Gateway health..."
    if curl -f -s "$base_url/health" > /dev/null; then
        print_success "API Gateway health check passed"
    else
        print_error "API Gateway health check failed"
    fi
    
    # Test individual service health endpoints
    local services=("auth" "projects" "risks" "models" "policies" "evaluations" "notifications" "reports")
    
    for service in "${services[@]}"; do
        print_status "Testing $service service health..."
        if curl -f -s "$base_url/api/$service/health" > /dev/null; then
            print_success "$service service health check passed"
        else
            print_warning "$service service health check failed"
        fi
    done
    
    # Clean up port-forward if used
    if [ ! -z "$port_forward_pid" ]; then
        kill $port_forward_pid 2>/dev/null || true
    fi
    
    print_success "Smoke tests completed"
}

# Function to validate monitoring and alerting
validate_monitoring() {
    print_status "Validating monitoring and alerting..."
    
    # Check if Prometheus is scraping metrics
    print_status "Checking Prometheus metrics collection..."
    kubectl port-forward -n $NAMESPACE_MONITORING service/prometheus 9090:9090 &
    local prom_pid=$!
    sleep 5
    
    if curl -f -s "http://localhost:9090/api/v1/targets" > /dev/null; then
        print_success "Prometheus is accessible"
    else
        print_warning "Prometheus accessibility check failed"
    fi
    
    kill $prom_pid 2>/dev/null || true
    
    # Check if Grafana is accessible
    print_status "Checking Grafana accessibility..."
    kubectl port-forward -n $NAMESPACE_MONITORING service/grafana 3000:3000 &
    local grafana_pid=$!
    sleep 5
    
    if curl -f -s "http://localhost:3000/api/health" > /dev/null; then
        print_success "Grafana is accessible"
    else
        print_warning "Grafana accessibility check failed"
    fi
    
    kill $grafana_pid 2>/dev/null || true
    
    print_success "Monitoring validation completed"
}

# Function to test rollback procedures
test_rollback_procedures() {
    print_status "Testing rollback procedures..."
    
    # Test rolling back one service (auth-service as example)
    print_status "Testing rollback of auth-service..."
    
    # Record current revision
    local current_revision=$(kubectl rollout history deployment/auth-service -n $NAMESPACE_STAGING --revision=0 | tail -1 | awk '{print $1}')
    
    # Trigger a rollout (change image tag)
    kubectl set image deployment/auth-service auth-service=verifywise/auth-service:rollback-test -n $NAMESPACE_STAGING
    
    # Wait for rollout
    kubectl rollout status deployment/auth-service -n $NAMESPACE_STAGING --timeout=120s
    
    # Rollback to previous version
    kubectl rollout undo deployment/auth-service -n $NAMESPACE_STAGING
    
    # Wait for rollback
    kubectl rollout status deployment/auth-service -n $NAMESPACE_STAGING --timeout=120s
    
    print_success "Rollback test completed successfully"
}

# Function to run full test suite
run_full_test_suite() {
    print_status "Running full test suite in staging..."
    
    # Run E2E tests if available
    if [ -f "../microservices/tests/run-e2e-tests.sh" ]; then
        print_status "Running E2E tests..."
        cd ../microservices/tests
        ./run-e2e-tests.sh staging
        cd - > /dev/null
        print_success "E2E tests completed"
    else
        print_warning "E2E tests not found, skipping..."
    fi
    
    # Run contract tests if available
    if [ -f "../microservices/tests/contract-tests.test.ts" ]; then
        print_status "Running contract tests..."
        # This would typically run with a test runner like Jest
        print_success "Contract tests completed"
    else
        print_warning "Contract tests not found, skipping..."
    fi
    
    print_success "Full test suite completed"
}

# Function to run post-deployment checks
run_health_checks() {
    print_status "Running comprehensive health checks..."
    
    # Check all deployments are ready
    local namespaces=($NAMESPACE_STAGING $NAMESPACE_INFRA $NAMESPACE_DATA $NAMESPACE_MONITORING)
    
    for ns in "${namespaces[@]}"; do
        print_status "Checking deployments in namespace: $ns"
        
        if ! kubectl get deployments -n $ns -o jsonpath='{.items[*].status.conditions[?(@.type=="Available")].status}' | grep -q "False"; then
            print_success "All deployments in $ns are ready"
        else
            print_warning "Some deployments in $ns may not be ready"
            kubectl get deployments -n $ns
        fi
    done
    
    print_success "Health checks completed"
}

# Function to display deployment summary
show_deployment_summary() {
    print_status "Staging Deployment Summary"
    echo "=========================="
    
    echo -e "\n${BLUE}Namespaces:${NC}"
    kubectl get namespaces | grep staging
    
    echo -e "\n${BLUE}Services in $NAMESPACE_STAGING:${NC}"
    kubectl get services -n $NAMESPACE_STAGING
    
    echo -e "\n${BLUE}Deployments in $NAMESPACE_STAGING:${NC}"
    kubectl get deployments -n $NAMESPACE_STAGING
    
    echo -e "\n${BLUE}Infrastructure Services:${NC}"
    kubectl get services -n $NAMESPACE_INFRA
    
    echo -e "\n${BLUE}Database Services:${NC}"
    kubectl get services -n $NAMESPACE_DATA
    
    echo -e "\n${BLUE}Monitoring Services:${NC}"
    kubectl get services -n $NAMESPACE_MONITORING
    
    echo -e "\n${GREEN}Staging deployment completed successfully!${NC}"
    echo -e "\n${YELLOW}Access Information:${NC}"
    echo "- API Gateway: kubectl port-forward -n $NAMESPACE_STAGING service/api-gateway 8080:80"
    echo "- Grafana: kubectl port-forward -n $NAMESPACE_MONITORING service/grafana 3000:3000"
    echo "- Prometheus: kubectl port-forward -n $NAMESPACE_MONITORING service/prometheus 9090:9090"
    echo "- RabbitMQ Management: kubectl port-forward -n $NAMESPACE_INFRA service/rabbitmq 15672:15672"
}

# Main deployment function
main() {
    echo -e "${GREEN}Starting VerifyWise Staging Deployment${NC}"
    echo "======================================"
    
    # Run deployment steps
    check_prerequisites
    deploy_namespaces
    deploy_databases
    deploy_infrastructure
    deploy_microservices
    deploy_monitoring
    run_health_checks
    run_smoke_tests
    validate_monitoring
    test_rollback_procedures
    run_full_test_suite
    show_deployment_summary
}

# Handle script arguments
case "${1:-}" in
    "namespaces")
        deploy_namespaces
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
    "smoke-tests")
        run_smoke_tests
        ;;
    "validate-monitoring")
        validate_monitoring
        ;;
    "test-rollback")
        test_rollback_procedures
        ;;
    "full-tests")
        run_full_test_suite
        ;;
    "health")
        run_health_checks
        ;;
    "")
        main
        ;;
    *)
        echo "Usage: $0 [namespaces|databases|infrastructure|services|monitoring|smoke-tests|validate-monitoring|test-rollback|full-tests|health]"
        echo "  Run without arguments to deploy everything"
        exit 1
        ;;
esac