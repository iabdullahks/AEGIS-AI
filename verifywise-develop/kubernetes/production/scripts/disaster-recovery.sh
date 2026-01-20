#!/bin/bash

# Disaster Recovery Script for VerifyWise Production
# This script handles disaster recovery scenarios including data restoration and service recovery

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
S3_BUCKET="verifywise-backups-prod"
S3_REGION="us-west-2"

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

# Function to check prerequisites
check_prerequisites() {
    print_status "Checking disaster recovery prerequisites..."
    
    if ! command -v kubectl &> /dev/null; then
        print_error "kubectl is not installed or not in PATH"
        exit 1
    fi
    
    if ! command -v aws &> /dev/null; then
        print_error "AWS CLI is not installed or not in PATH"
        exit 1
    fi
    
    if ! kubectl cluster-info &> /dev/null; then
        print_error "kubectl is not configured or cluster is not accessible"
        exit 1
    fi
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        print_error "AWS credentials are not configured"
        exit 1
    fi
    
    print_success "Prerequisites check passed"
}

# Function to list available backups
list_backups() {
    local backup_type=${1:-"all"}
    
    print_status "Listing available backups..."
    
    case $backup_type in
        "database"|"db")
            print_status "Database backups:"
            aws s3 ls s3://$S3_BUCKET/postgres/ --recursive --human-readable | tail -20
            ;;
        "config")
            print_status "Configuration backups:"
            aws s3 ls s3://$S3_BUCKET/configs/ --recursive --human-readable | tail -20
            ;;
        "volume")
            print_status "Volume snapshots:"
            kubectl get volumesnapshots -A -l backup-type=scheduled --sort-by=.metadata.creationTimestamp
            ;;
        "all"|*)
            print_status "All available backups:"
            echo -e "\n${BLUE}Database backups (last 10):${NC}"
            aws s3 ls s3://$S3_BUCKET/postgres/ --recursive --human-readable | tail -10
            echo -e "\n${BLUE}Configuration backups (last 10):${NC}"
            aws s3 ls s3://$S3_BUCKET/configs/ --recursive --human-readable | tail -10
            echo -e "\n${BLUE}Volume snapshots:${NC}"
            kubectl get volumesnapshots -A -l backup-type=scheduled --sort-by=.metadata.creationTimestamp | tail -10
            ;;
    esac
}

# Function to restore database from backup
restore_database() {
    local backup_date=${1:-$(date +%Y%m%d)}
    local database_name=${2:-"all"}
    
    print_status "Starting database restoration for date: $backup_date"
    
    # Create temporary pod for restoration
    cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: db-restore-$(date +%s)
  namespace: $NAMESPACE_DATA
  labels:
    app: db-restore
spec:
  restartPolicy: Never
  containers:
  - name: postgres-restore
    image: postgres:15-alpine
    command: ["/bin/sh"]
    args: ["-c", "sleep 3600"]
    env:
    - name: PGPASSWORD
      valueFrom:
        secretKeyRef:
          name: database-secrets
          key: postgres-password
    - name: AWS_ACCESS_KEY_ID
      valueFrom:
        secretKeyRef:
          name: backup-credentials
          key: ACCESS_KEY_ID
    - name: AWS_SECRET_ACCESS_KEY
      valueFrom:
        secretKeyRef:
          name: backup-credentials
          key: SECRET_ACCESS_KEY
    - name: AWS_DEFAULT_REGION
      value: "$S3_REGION"
    volumeMounts:
    - name: restore-storage
      mountPath: /restore
  volumes:
  - name: restore-storage
    emptyDir:
      sizeLimit: 50Gi
EOF

    # Wait for pod to be ready
    kubectl wait --for=condition=Ready pod -l app=db-restore -n $NAMESPACE_DATA --timeout=300s
    
    local restore_pod=$(kubectl get pods -n $NAMESPACE_DATA -l app=db-restore -o jsonpath='{.items[0].metadata.name}')
    
    if [ "$database_name" = "all" ]; then
        local databases=("auth_service_db" "project_service_db" "risk_service_db" "model_service_db" "policy_service_db" "evaluation_service_db" "notification_service_db" "reporting_service_db")
    else
        local databases=("$database_name")
    fi
    
    for db in "${databases[@]}"; do
        print_status "Restoring database: $db"
        
        # Find the latest backup for the specified date
        local backup_file=$(aws s3 ls s3://$S3_BUCKET/postgres/$backup_date/ | grep $db | tail -1 | awk '{print $4}')
        
        if [ -z "$backup_file" ]; then
            print_error "No backup found for database $db on date $backup_date"
            continue
        fi
        
        print_status "Found backup: $backup_file"
        
        # Download backup
        kubectl exec -n $NAMESPACE_DATA $restore_pod -- aws s3 cp s3://$S3_BUCKET/postgres/$backup_date/$backup_file /restore/$backup_file
        
        # Drop existing database (WARNING: This will delete all data!)
        print_warning "Dropping existing database: $db"
        kubectl exec -n $NAMESPACE_DATA $restore_pod -- psql -h postgres-service -U postgres -c "DROP DATABASE IF EXISTS $db;"
        
        # Create new database
        kubectl exec -n $NAMESPACE_DATA $restore_pod -- psql -h postgres-service -U postgres -c "CREATE DATABASE $db OWNER verifywise;"
        
        # Restore database
        print_status "Restoring database from backup..."
        kubectl exec -n $NAMESPACE_DATA $restore_pod -- pg_restore -h postgres-service -U postgres -d $db --no-password --verbose /restore/$backup_file
        
        if [ $? -eq 0 ]; then
            print_success "Successfully restored database: $db"
        else
            print_error "Failed to restore database: $db"
        fi
    done
    
    # Cleanup restore pod
    kubectl delete pod $restore_pod -n $NAMESPACE_DATA
    
    print_success "Database restoration completed"
}

# Function to restore configuration
restore_configuration() {
    local backup_date=${1:-$(date +%Y%m%d)}
    
    print_status "Starting configuration restoration for date: $backup_date"
    
    # Create temporary directory for configs
    local temp_dir=$(mktemp -d)
    
    # Download configuration backups
    print_status "Downloading configuration backups..."
    aws s3 sync s3://$S3_BUCKET/configs/$backup_date/ $temp_dir/
    
    if [ ! "$(ls -A $temp_dir)" ]; then
        print_error "No configuration backups found for date: $backup_date"
        rm -rf $temp_dir
        exit 1
    fi
    
    # List available config files
    print_status "Available configuration files:"
    ls -la $temp_dir/
    
    # Ask user which configs to restore
    echo -e "\n${YELLOW}WARNING: This will overwrite existing configurations!${NC}"
    read -p "Do you want to restore ConfigMaps? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if [ -f "$temp_dir/configmaps_"*.yaml ]; then
            local configmap_file=$(ls $temp_dir/configmaps_*.yaml | head -1)
            print_status "Restoring ConfigMaps from: $configmap_file"
            kubectl apply -f $configmap_file
            print_success "ConfigMaps restored"
        fi
    fi
    
    read -p "Do you want to restore Services? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if [ -f "$temp_dir/services_"*.yaml ]; then
            local services_file=$(ls $temp_dir/services_*.yaml | head -1)
            print_status "Restoring Services from: $services_file"
            kubectl apply -f $services_file
            print_success "Services restored"
        fi
    fi
    
    read -p "Do you want to restore NetworkPolicies? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if [ -f "$temp_dir/networkpolicies_"*.yaml ]; then
            local netpol_file=$(ls $temp_dir/networkpolicies_*.yaml | head -1)
            print_status "Restoring NetworkPolicies from: $netpol_file"
            kubectl apply -f $netpol_file
            print_success "NetworkPolicies restored"
        fi
    fi
    
    # Cleanup
    rm -rf $temp_dir
    
    print_success "Configuration restoration completed"
}

# Function to restore from volume snapshot
restore_from_snapshot() {
    local snapshot_name=$1
    local target_pvc=$2
    
    if [ -z "$snapshot_name" ] || [ -z "$target_pvc" ]; then
        print_error "Usage: restore_from_snapshot <snapshot_name> <target_pvc>"
        exit 1
    fi
    
    print_status "Restoring PVC $target_pvc from snapshot $snapshot_name"
    
    # Get snapshot details
    local snapshot_namespace=$(kubectl get volumesnapshots -A | grep $snapshot_name | awk '{print $1}')
    
    if [ -z "$snapshot_namespace" ]; then
        print_error "Snapshot $snapshot_name not found"
        exit 1
    fi
    
    # Create new PVC from snapshot
    cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: $target_pvc-restored
  namespace: $snapshot_namespace
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: fast-ssd
  resources:
    requests:
      storage: 100Gi
  dataSource:
    name: $snapshot_name
    kind: VolumeSnapshot
    apiGroup: snapshot.storage.k8s.io
EOF

    # Wait for PVC to be bound
    kubectl wait --for=condition=Bound pvc/$target_pvc-restored -n $snapshot_namespace --timeout=300s
    
    print_success "PVC restored from snapshot. New PVC: $target_pvc-restored"
    print_warning "You may need to update deployments to use the new PVC"
}

# Function to perform full disaster recovery
full_disaster_recovery() {
    local backup_date=${1:-$(date +%Y%m%d)}
    
    print_status "Starting full disaster recovery for date: $backup_date"
    
    echo -e "\n${RED}WARNING: This will perform a full disaster recovery!${NC}"
    echo "This includes:"
    echo "1. Restoring all databases"
    echo "2. Restoring configurations"
    echo "3. Restarting all services"
    echo ""
    read -p "Are you absolutely sure you want to proceed? (type 'YES' to continue): " -r
    
    if [ "$REPLY" != "YES" ]; then
        print_warning "Disaster recovery cancelled by user"
        exit 0
    fi
    
    # Step 1: Scale down all services
    print_status "Scaling down all services..."
    kubectl scale deployment --all --replicas=0 -n $NAMESPACE_PROD
    kubectl wait --for=condition=Available=false deployment --all -n $NAMESPACE_PROD --timeout=300s
    
    # Step 2: Restore databases
    print_status "Restoring databases..."
    restore_database $backup_date "all"
    
    # Step 3: Restore configurations
    print_status "Restoring configurations..."
    restore_configuration $backup_date
    
    # Step 4: Scale up services
    print_status "Scaling up services..."
    kubectl scale deployment --all --replicas=3 -n $NAMESPACE_PROD
    kubectl wait --for=condition=Available deployment --all -n $NAMESPACE_PROD --timeout=600s
    
    # Step 5: Run health checks
    print_status "Running health checks..."
    sleep 60  # Wait for services to stabilize
    
    local failed_services=0
    for deployment in $(kubectl get deployments -n $NAMESPACE_PROD -o jsonpath='{.items[*].metadata.name}'); do
        if kubectl rollout status deployment/$deployment -n $NAMESPACE_PROD --timeout=300s; then
            print_success "Service $deployment is healthy"
        else
            print_error "Service $deployment failed health check"
            ((failed_services++))
        fi
    done
    
    if [ $failed_services -eq 0 ]; then
        print_success "Full disaster recovery completed successfully!"
    else
        print_error "Disaster recovery completed with $failed_services failed services"
        exit 1
    fi
}

# Function to test disaster recovery procedures
test_disaster_recovery() {
    print_status "Testing disaster recovery procedures..."
    
    # Test 1: Check backup availability
    print_status "Test 1: Checking backup availability..."
    local recent_backups=$(aws s3 ls s3://$S3_BUCKET/postgres/ --recursive | wc -l)
    if [ $recent_backups -gt 0 ]; then
        print_success "Database backups are available ($recent_backups files)"
    else
        print_error "No database backups found"
    fi
    
    # Test 2: Check volume snapshots
    print_status "Test 2: Checking volume snapshots..."
    local snapshot_count=$(kubectl get volumesnapshots -A -l backup-type=scheduled --no-headers | wc -l)
    if [ $snapshot_count -gt 0 ]; then
        print_success "Volume snapshots are available ($snapshot_count snapshots)"
    else
        print_error "No volume snapshots found"
    fi
    
    # Test 3: Check configuration backups
    print_status "Test 3: Checking configuration backups..."
    local config_backups=$(aws s3 ls s3://$S3_BUCKET/configs/ --recursive | wc -l)
    if [ $config_backups -gt 0 ]; then
        print_success "Configuration backups are available ($config_backups files)"
    else
        print_error "No configuration backups found"
    fi
    
    # Test 4: Check cluster connectivity
    print_status "Test 4: Checking cluster connectivity..."
    if kubectl get nodes &> /dev/null; then
        local node_count=$(kubectl get nodes --no-headers | wc -l)
        print_success "Cluster is accessible ($node_count nodes)"
    else
        print_error "Cannot access cluster"
    fi
    
    # Test 5: Check service health
    print_status "Test 5: Checking service health..."
    local unhealthy_services=0
    for deployment in $(kubectl get deployments -n $NAMESPACE_PROD -o jsonpath='{.items[*].metadata.name}'); do
        local ready_replicas=$(kubectl get deployment $deployment -n $NAMESPACE_PROD -o jsonpath='{.status.readyReplicas}')
        local desired_replicas=$(kubectl get deployment $deployment -n $NAMESPACE_PROD -o jsonpath='{.spec.replicas}')
        
        if [ "$ready_replicas" = "$desired_replicas" ]; then
            print_success "Service $deployment is healthy ($ready_replicas/$desired_replicas)"
        else
            print_warning "Service $deployment is not fully healthy ($ready_replicas/$desired_replicas)"
            ((unhealthy_services++))
        fi
    done
    
    if [ $unhealthy_services -eq 0 ]; then
        print_success "All disaster recovery tests passed!"
    else
        print_warning "Some tests failed or showed warnings"
    fi
}

# Function to show help
show_help() {
    echo "VerifyWise Disaster Recovery Script"
    echo "=================================="
    echo ""
    echo "Usage: $0 <command> [options]"
    echo ""
    echo "Commands:"
    echo "  list-backups [type]           List available backups (database|config|volume|all)"
    echo "  restore-db [date] [db_name]   Restore database from backup"
    echo "  restore-config [date]         Restore configuration from backup"
    echo "  restore-snapshot <name> <pvc> Restore PVC from volume snapshot"
    echo "  full-recovery [date]          Perform full disaster recovery"
    echo "  test                          Test disaster recovery procedures"
    echo "  help                          Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 list-backups database"
    echo "  $0 restore-db 20240115 auth_service_db"
    echo "  $0 restore-config 20240115"
    echo "  $0 full-recovery 20240115"
    echo "  $0 test"
}

# Main function
main() {
    local command=${1:-"help"}
    
    case $command in
        "list-backups"|"list")
            check_prerequisites
            list_backups $2
            ;;
        "restore-db"|"restore-database")
            check_prerequisites
            restore_database $2 $3
            ;;
        "restore-config"|"restore-configuration")
            check_prerequisites
            restore_configuration $2
            ;;
        "restore-snapshot")
            check_prerequisites
            restore_from_snapshot $2 $3
            ;;
        "full-recovery"|"full")
            check_prerequisites
            full_disaster_recovery $2
            ;;
        "test")
            check_prerequisites
            test_disaster_recovery
            ;;
        "help"|*)
            show_help
            ;;
    esac
}

# Run main function with all arguments
main "$@"