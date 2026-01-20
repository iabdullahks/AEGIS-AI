#!/bin/bash

# Setup CI/CD for VerifyWise Microservices
# This script helps configure the CI/CD pipelines

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Helper functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check kubectl
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl not found. Please install kubectl."
        exit 1
    fi
    
    # Check gh CLI
    if ! command -v gh &> /dev/null; then
        log_warn "GitHub CLI (gh) not found. Some features will be limited."
        log_warn "Install from: https://cli.github.com/"
    fi
    
    # Check base64
    if ! command -v base64 &> /dev/null; then
        log_error "base64 not found. Please install base64."
        exit 1
    fi
    
    log_info "Prerequisites check complete."
}

# Generate kubeconfig for CI/CD
generate_kubeconfig() {
    log_info "Generating kubeconfig for CI/CD..."
    
    # Get current context
    CURRENT_CONTEXT=$(kubectl config current-context)
    log_info "Current context: $CURRENT_CONTEXT"
    
    # Create temporary kubeconfig
    TEMP_KUBECONFIG=$(mktemp)
    kubectl config view --minify --flatten > "$TEMP_KUBECONFIG"
    
    # Encode to base64
    KUBECONFIG_BASE64=$(cat "$TEMP_KUBECONFIG" | base64 -w 0 2>/dev/null || cat "$TEMP_KUBECONFIG" | base64)
    
    log_info "Kubeconfig generated and encoded."
    log_info "Add this to GitHub Secrets as KUBE_CONFIG:"
    echo ""
    echo "$KUBECONFIG_BASE64"
    echo ""
    
    # Cleanup
    rm "$TEMP_KUBECONFIG"
}

# Create Kubernetes secrets for services
create_k8s_secrets() {
    local ENVIRONMENT=$1
    
    log_info "Creating Kubernetes secrets for $ENVIRONMENT environment..."
    
    # Prompt for values
    read -p "Database host (default: postgres.verifywise-$ENVIRONMENT.svc.cluster.local): " DB_HOST
    DB_HOST=${DB_HOST:-postgres.verifywise-$ENVIRONMENT.svc.cluster.local}
    
    read -p "Database port (default: 5432): " DB_PORT
    DB_PORT=${DB_PORT:-5432}
    
    read -p "Database name (default: verifywise): " DB_NAME
    DB_NAME=${DB_NAME:-verifywise}
    
    read -p "Database user (default: verifywise): " DB_USER
    DB_USER=${DB_USER:-verifywise}
    
    read -sp "Database password: " DB_PASSWORD
    echo ""
    
    read -sp "JWT secret: " JWT_SECRET
    echo ""
    
    # Create backend secrets
    kubectl create secret generic backend-secrets \
        --from-literal=db-host="$DB_HOST" \
        --from-literal=db-port="$DB_PORT" \
        --from-literal=db-name="$DB_NAME" \
        --from-literal=db-user="$DB_USER" \
        --from-literal=db-password="$DB_PASSWORD" \
        --from-literal=jwt-secret="$JWT_SECRET" \
        -n "verifywise-$ENVIRONMENT" \
        --dry-run=client -o yaml | kubectl apply -f -
    
    log_info "Backend secrets created for $ENVIRONMENT."
    
    # Create EvalServer secrets
    read -p "EvalServer database URL: " EVAL_DB_URL
    
    kubectl create secret generic evalserver-secrets \
        --from-literal=database-url="$EVAL_DB_URL" \
        -n "verifywise-$ENVIRONMENT" \
        --dry-run=client -o yaml | kubectl apply -f -
    
    log_info "EvalServer secrets created for $ENVIRONMENT."
}

# Setup GitHub secrets
setup_github_secrets() {
    log_info "Setting up GitHub secrets..."
    
    if ! command -v gh &> /dev/null; then
        log_error "GitHub CLI (gh) is required for this step."
        log_info "Please manually add secrets to GitHub:"
        log_info "1. Go to Settings → Secrets and variables → Actions"
        log_info "2. Add KUBE_CONFIG secret with the base64 encoded kubeconfig"
        return
    fi
    
    # Check if authenticated
    if ! gh auth status &> /dev/null; then
        log_info "Please authenticate with GitHub CLI:"
        gh auth login
    fi
    
    # Generate kubeconfig
    TEMP_KUBECONFIG=$(mktemp)
    kubectl config view --minify --flatten > "$TEMP_KUBECONFIG"
    KUBECONFIG_BASE64=$(cat "$TEMP_KUBECONFIG" | base64 -w 0 2>/dev/null || cat "$TEMP_KUBECONFIG" | base64)
    rm "$TEMP_KUBECONFIG"
    
    # Set secret
    echo "$KUBECONFIG_BASE64" | gh secret set KUBE_CONFIG
    
    log_info "GitHub secret KUBE_CONFIG set successfully."
}

# Verify CI/CD setup
verify_setup() {
    log_info "Verifying CI/CD setup..."
    
    # Check GitHub workflows exist
    if [ ! -f "../../.github/workflows/ci-build-test.yml" ]; then
        log_error "CI workflow not found at .github/workflows/ci-build-test.yml"
        return 1
    fi
    
    if [ ! -f "../../.github/workflows/docker-build-push.yml" ]; then
        log_error "Docker workflow not found at .github/workflows/docker-build-push.yml"
        return 1
    fi
    
    if [ ! -f "../../.github/workflows/deploy-kubernetes.yml" ]; then
        log_error "Deploy workflow not found at .github/workflows/deploy-kubernetes.yml"
        return 1
    fi
    
    if [ ! -f "../../.github/workflows/rollback.yml" ]; then
        log_error "Rollback workflow not found at .github/workflows/rollback.yml"
        return 1
    fi
    
    log_info "All workflow files found."
    
    # Check Kubernetes secrets
    for ENV in dev staging prod; do
        if kubectl get namespace "verifywise-$ENV" &> /dev/null; then
            log_info "Checking secrets in verifywise-$ENV..."
            
            if kubectl get secret backend-secrets -n "verifywise-$ENV" &> /dev/null; then
                log_info "✓ backend-secrets exists in $ENV"
            else
                log_warn "✗ backend-secrets missing in $ENV"
            fi
            
            if kubectl get secret evalserver-secrets -n "verifywise-$ENV" &> /dev/null; then
                log_info "✓ evalserver-secrets exists in $ENV"
            else
                log_warn "✗ evalserver-secrets missing in $ENV"
            fi
        else
            log_warn "Namespace verifywise-$ENV does not exist"
        fi
    done
    
    log_info "Verification complete."
}

# Test CI/CD pipeline
test_pipeline() {
    log_info "Testing CI/CD pipeline..."
    
    if ! command -v gh &> /dev/null; then
        log_error "GitHub CLI (gh) is required for this step."
        return 1
    fi
    
    # List recent workflow runs
    log_info "Recent workflow runs:"
    gh run list --limit 5
    
    # Trigger a test deployment to dev
    read -p "Trigger a test deployment to dev environment? (y/n): " TRIGGER
    if [ "$TRIGGER" = "y" ]; then
        log_info "Triggering deployment to dev..."
        gh workflow run deploy-kubernetes.yml \
            -f environment=dev \
            -f service=infrastructure
        
        log_info "Deployment triggered. Check status with: gh run list"
    fi
}

# Main menu
show_menu() {
    echo ""
    echo "=========================================="
    echo "  VerifyWise CI/CD Setup"
    echo "=========================================="
    echo "1. Check prerequisites"
    echo "2. Generate kubeconfig for GitHub"
    echo "3. Create Kubernetes secrets"
    echo "4. Setup GitHub secrets (requires gh CLI)"
    echo "5. Verify CI/CD setup"
    echo "6. Test CI/CD pipeline"
    echo "7. Run all setup steps"
    echo "0. Exit"
    echo "=========================================="
    echo ""
}

# Main function
main() {
    while true; do
        show_menu
        read -p "Select an option: " OPTION
        
        case $OPTION in
            1)
                check_prerequisites
                ;;
            2)
                generate_kubeconfig
                ;;
            3)
                read -p "Environment (dev/staging/prod): " ENV
                create_k8s_secrets "$ENV"
                ;;
            4)
                setup_github_secrets
                ;;
            5)
                verify_setup
                ;;
            6)
                test_pipeline
                ;;
            7)
                check_prerequisites
                echo ""
                read -p "Setup GitHub secrets? (requires gh CLI) (y/n): " SETUP_GH
                if [ "$SETUP_GH" = "y" ]; then
                    setup_github_secrets
                fi
                echo ""
                read -p "Create Kubernetes secrets for dev? (y/n): " CREATE_DEV
                if [ "$CREATE_DEV" = "y" ]; then
                    create_k8s_secrets "dev"
                fi
                echo ""
                verify_setup
                ;;
            0)
                log_info "Exiting..."
                exit 0
                ;;
            *)
                log_error "Invalid option. Please try again."
                ;;
        esac
        
        echo ""
        read -p "Press Enter to continue..."
    done
}

# Run main function
main
