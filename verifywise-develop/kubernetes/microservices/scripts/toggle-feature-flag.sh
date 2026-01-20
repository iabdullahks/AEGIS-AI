#!/bin/bash

# Toggle Feature Flag Script
# This script toggles the Auth Service feature flag between enabled and disabled states
# Requirements: 10.4

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"
CONFIGMAP_NAME="feature-flags"
FLAG_KEY="auth-service-enabled"

# Function to print colored output
print_info() {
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

# Function to check if kubectl is available
check_kubectl() {
    if ! command -v kubectl &> /dev/null; then
        print_error "kubectl is not installed or not in PATH"
        exit 1
    fi
}

# Function to check if namespace exists
check_namespace() {
    if ! kubectl get namespace "$NAMESPACE" &> /dev/null; then
        print_error "Namespace '$NAMESPACE' does not exist"
        exit 1
    fi
}

# Function to check if ConfigMap exists
check_configmap() {
    if ! kubectl get configmap "$CONFIGMAP_NAME" -n "$NAMESPACE" &> /dev/null; then
        print_error "ConfigMap '$CONFIGMAP_NAME' does not exist in namespace '$NAMESPACE'"
        exit 1
    fi
}

# Function to get current flag value
get_current_value() {
    kubectl get configmap "$CONFIGMAP_NAME" -n "$NAMESPACE" -o jsonpath="{.data.$FLAG_KEY}"
}

# Function to set flag value
set_flag_value() {
    local new_value=$1
    kubectl patch configmap "$CONFIGMAP_NAME" -n "$NAMESPACE" \
        --type merge \
        -p "{\"data\":{\"$FLAG_KEY\":\"$new_value\"}}"
}

# Function to restart API Gateway pods
restart_api_gateway() {
    print_info "Restarting API Gateway pods to apply changes..."
    kubectl rollout restart deployment/api-gateway-jwt -n "$NAMESPACE" 2>/dev/null || \
    kubectl rollout restart deployment/api-gateway -n "$NAMESPACE" 2>/dev/null || \
    print_warning "Could not find API Gateway deployment to restart"
}

# Function to wait for rollout
wait_for_rollout() {
    print_info "Waiting for API Gateway rollout to complete..."
    kubectl rollout status deployment/api-gateway-jwt -n "$NAMESPACE" --timeout=60s 2>/dev/null || \
    kubectl rollout status deployment/api-gateway -n "$NAMESPACE" --timeout=60s 2>/dev/null || \
    print_warning "Could not verify rollout status"
}

# Function to verify the change
verify_change() {
    local expected_value=$1
    sleep 2  # Give it a moment to propagate
    local actual_value=$(get_current_value)
    
    if [ "$actual_value" = "$expected_value" ]; then
        print_success "Feature flag is now set to: $actual_value"
        return 0
    else
        print_error "Feature flag verification failed. Expected: $expected_value, Got: $actual_value"
        return 1
    fi
}

# Function to display current status
show_status() {
    print_info "Current Feature Flag Status:"
    echo "  Namespace: $NAMESPACE"
    echo "  ConfigMap: $CONFIGMAP_NAME"
    echo "  Flag Key: $FLAG_KEY"
    
    local current_value=$(get_current_value)
    if [ "$current_value" = "true" ]; then
        echo -e "  Current Value: ${GREEN}$current_value${NC} (Auth Service ENABLED)"
    else
        echo -e "  Current Value: ${RED}$current_value${NC} (Auth Service DISABLED - using monolith)"
    fi
}

# Function to enable Auth Service
enable_auth_service() {
    print_info "Enabling Auth Service..."
    set_flag_value "true"
    
    if verify_change "true"; then
        restart_api_gateway
        wait_for_rollout
        print_success "Auth Service is now ENABLED"
        print_info "Requests to /api/auth/* and /api/users/* will be routed to Auth Service"
    else
        print_error "Failed to enable Auth Service"
        exit 1
    fi
}

# Function to disable Auth Service
disable_auth_service() {
    print_info "Disabling Auth Service..."
    set_flag_value "false"
    
    if verify_change "false"; then
        restart_api_gateway
        wait_for_rollout
        print_success "Auth Service is now DISABLED"
        print_info "Requests to /api/auth/* and /api/users/* will be routed to Monolith Backend"
    else
        print_error "Failed to disable Auth Service"
        exit 1
    fi
}

# Function to toggle the flag
toggle_flag() {
    local current_value=$(get_current_value)
    
    if [ "$current_value" = "true" ]; then
        disable_auth_service
    else
        enable_auth_service
    fi
}

# Function to display usage
usage() {
    cat << EOF
Usage: $0 [COMMAND]

Commands:
    status      Show current feature flag status
    enable      Enable Auth Service (route to microservice)
    disable     Disable Auth Service (route to monolith)
    toggle      Toggle between enabled and disabled
    help        Show this help message

Environment Variables:
    NAMESPACE   Kubernetes namespace (default: verifywise-dev)

Examples:
    $0 status
    $0 enable
    $0 disable
    $0 toggle
    NAMESPACE=production $0 enable

EOF
}

# Main script
main() {
    local command=${1:-status}
    
    # Check prerequisites
    check_kubectl
    check_namespace
    check_configmap
    
    case "$command" in
        status)
            show_status
            ;;
        enable)
            enable_auth_service
            ;;
        disable)
            disable_auth_service
            ;;
        toggle)
            toggle_flag
            ;;
        help|--help|-h)
            usage
            ;;
        *)
            print_error "Unknown command: $command"
            usage
            exit 1
            ;;
    esac
}

# Run main function
main "$@"
