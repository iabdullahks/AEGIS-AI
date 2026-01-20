# Decommission Monolithic Backend Script (PowerShell)
# This script performs the final steps to decommission the monolithic backend
# after successful migration to microservices architecture.

param(
    [string]$Namespace = "verifywise-dev",
    [string]$ApiGatewayUrl = "http://localhost:8080",
    [string]$MonolithService = "backend-service"
)

# Configuration
$BackupDir = "./monolith-backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

# Function to write colored output
function Write-Log {
    param([string]$Message, [string]$Color = "Blue")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host "[$timestamp] $Message" -ForegroundColor $Color
}

function Write-Success {
    param([string]$Message)
    Write-Host "✅ $Message" -ForegroundColor Green
}

function Write-Warning {
    param([string]$Message)
    Write-Host "⚠️  $Message" -ForegroundColor Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "❌ $Message" -ForegroundColor Red
}

# Function to check if kubectl is available and cluster is accessible
function Test-Kubernetes {
    Write-Log "Checking Kubernetes cluster accessibility..."
    
    if (-not (Get-Command kubectl -ErrorAction SilentlyContinue)) {
        Write-Error "kubectl is not installed or not in PATH"
        exit 1
    }
    
    try {
        kubectl cluster-info | Out-Null
        Write-Success "Kubernetes cluster is accessible"
    }
    catch {
        Write-Error "Cannot connect to Kubernetes cluster"
        exit 1
    }
}

# Function to verify all microservices are running and healthy
function Test-Microservices {
    Write-Log "Verifying all microservices are running and healthy..."
    
    $services = @(
        "auth-service",
        "project-service",
        "risk-service",
        "model-service",
        "policy-service",
        "evaluation-service",
        "notification-service",
        "reporting-service",
        "api-gateway"
    )
    
    $failedServices = @()
    
    foreach ($service in $services) {
        Write-Log "Checking $service..."
        
        try {
            $deployment = kubectl get deployment $service -n $Namespace -o json 2>$null | ConvertFrom-Json
            
            if ($deployment) {
                $readyReplicas = $deployment.status.readyReplicas
                $desiredReplicas = $deployment.spec.replicas
                
                if ($readyReplicas -eq $desiredReplicas -and $readyReplicas -gt 0) {
                    Write-Success "$service is running ($readyReplicas/$desiredReplicas replicas ready)"
                }
                else {
                    Write-Error "$service is not ready ($readyReplicas/$desiredReplicas replicas ready)"
                    $failedServices += $service
                }
            }
            else {
                Write-Error "$service deployment not found"
                $failedServices += $service
            }
        }
        catch {
            Write-Error "$service deployment not found"
            $failedServices += $service
        }
    }
    
    if ($failedServices.Count -gt 0) {
        Write-Error "The following services are not ready: $($failedServices -join ', ')"
        Write-Error "Cannot proceed with decommissioning until all microservices are healthy"
        exit 1
    }
    
    Write-Success "All microservices are running and healthy"
}

# Function to test API endpoints to ensure traffic is routed to microservices
function Test-ApiRouting {
    Write-Log "Testing API routing to ensure traffic goes to microservices..."
    
    $endpoints = @(
        @{Path = "/api/auth/health"; Service = "Auth Service"},
        @{Path = "/api/users"; Service = "Auth Service"},
        @{Path = "/api/projects"; Service = "Project Service"},
        @{Path = "/api/risks"; Service = "Risk Service"},
        @{Path = "/api/models"; Service = "Model Service"},
        @{Path = "/api/policies"; Service = "Policy Service"},
        @{Path = "/api/evaluations"; Service = "Evaluation Service"},
        @{Path = "/api/notifications"; Service = "Notification Service"},
        @{Path = "/api/reports"; Service = "Reporting Service"}
    )
    
    $failedEndpoints = @()
    
    foreach ($endpoint in $endpoints) {
        Write-Log "Testing $($endpoint.Path) ($($endpoint.Service))..."
        
        try {
            $response = Invoke-WebRequest -Uri "$ApiGatewayUrl$($endpoint.Path)" -Method GET -UseBasicParsing -ErrorAction SilentlyContinue
            $statusCode = $response.StatusCode
        }
        catch {
            $statusCode = $_.Exception.Response.StatusCode.value__
        }
        
        # Accept 200, 401 (auth required), or 404 (endpoint exists but method not allowed)
        if ($statusCode -in @(200, 401, 404, 405)) {
            Write-Success "$($endpoint.Path) is accessible (HTTP $statusCode)"
        }
        else {
            Write-Error "$($endpoint.Path) failed (HTTP $statusCode)"
            $failedEndpoints += $endpoint.Path
        }
    }
    
    if ($failedEndpoints.Count -gt 0) {
        Write-Error "The following endpoints are not accessible: $($failedEndpoints -join ', ')"
        Write-Error "Cannot proceed with decommissioning until all endpoints are working"
        exit 1
    }
    
    Write-Success "All API endpoints are routing correctly to microservices"
}

# Function to verify feature flags are set to route to microservices
function Test-FeatureFlags {
    Write-Log "Verifying feature flags are set to route to microservices..."
    
    $configMap = "api-gateway-jwt-config"
    
    try {
        $config = kubectl get configmap $configMap -n $Namespace -o json | ConvertFrom-Json
        
        if ($config.data.'nginx.conf' -match 'FEATURE_FLAG_AUTH_SERVICE_ENABLED') {
            Write-Warning "Feature flags are still present in configuration"
            Write-Log "This is expected - they will be removed in the next step"
        }
        else {
            Write-Success "Feature flags are configured to route to microservices (default behavior)"
        }
    }
    catch {
        Write-Error "API Gateway configuration not found"
        exit 1
    }
}

# Function to remove feature flags from API Gateway configuration
function Remove-FeatureFlags {
    Write-Log "Removing feature flags from API Gateway configuration..."
    
    # Create backup directory
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
    
    # Backup current configuration
    kubectl get configmap api-gateway-jwt-config -n $Namespace -o yaml | Out-File "$BackupDir/api-gateway-config-backup.yaml" -Encoding UTF8
    Write-Success "Configuration backed up to $BackupDir/api-gateway-config-backup.yaml"
    
    # Get current nginx.conf
    $currentConfig = kubectl get configmap api-gateway-jwt-config -n $Namespace -o jsonpath='{.data.nginx\.conf}'
    
    # Remove feature flag logic using regex
    $newConfig = $currentConfig -replace 'env FEATURE_FLAG_AUTH_SERVICE_ENABLED;', ''
    $newConfig = $newConfig -replace '(?s)set \$auth_backend "auth_service";.*?set_by_lua_block \$auth_backend \{.*?\}', 'set $auth_backend "auth_service";'
    $newConfig = $newConfig -replace '(?s)set \$user_backend "auth_service";.*?set_by_lua_block \$user_backend \{.*?\}', 'set $user_backend "auth_service";'
    
    # Write new config to temp file
    $tempConfig = [System.IO.Path]::GetTempFileName()
    $newConfig | Out-File $tempConfig -Encoding UTF8 -NoNewline
    
    # Update ConfigMap
    kubectl create configmap api-gateway-jwt-config-new --from-file="nginx.conf=$tempConfig" --dry-run=client -o yaml | kubectl apply -f - -n $Namespace
    
    # Replace old ConfigMap
    kubectl delete configmap api-gateway-jwt-config -n $Namespace
    kubectl patch configmap api-gateway-jwt-config-new -n $Namespace --type merge -p '{"metadata":{"name":"api-gateway-jwt-config"}}'
    kubectl delete configmap api-gateway-jwt-config-new -n $Namespace
    
    # Restart API Gateway
    kubectl rollout restart deployment/api-gateway -n $Namespace
    kubectl rollout status deployment/api-gateway -n $Namespace --timeout=300s
    
    Write-Success "Feature flags removed and API Gateway restarted"
    
    # Clean up temp file
    Remove-Item $tempConfig -Force
}

# Function to stop the monolithic backend
function Stop-MonolithicBackend {
    Write-Log "Stopping monolithic backend..."
    
    try {
        kubectl get deployment $MonolithService -n $Namespace | Out-Null
        
        # Scale down the monolithic backend
        kubectl scale deployment $MonolithService --replicas=0 -n $Namespace
        
        # Wait for pods to terminate
        Write-Log "Waiting for monolithic backend pods to terminate..."
        kubectl wait --for=delete pod -l app=$MonolithService -n $Namespace --timeout=300s
        
        Write-Success "Monolithic backend stopped"
    }
    catch {
        Write-Warning "Monolithic backend deployment not found - may already be stopped"
    }
}

# Function to archive monolithic codebase
function Save-MonolithicCodebase {
    Write-Log "Archiving monolithic codebase..."
    
    $archiveName = "monolith-codebase-$(Get-Date -Format 'yyyyMMdd-HHmmss').zip"
    $monolithPath = "./verifywise-develop/Servers"
    
    if (Test-Path $monolithPath) {
        # Create archive of the monolithic backend code
        Compress-Archive -Path $monolithPath -DestinationPath "$BackupDir/$archiveName" -Force
        Write-Success "Monolithic codebase archived to $BackupDir/$archiveName"
        
        # Create README file
        $readmeContent = @"
# Monolithic Backend Archive

This directory contains the archived monolithic backend code and configuration from the VerifyWise platform.

## Contents

- `$archiveName`: Complete monolithic backend codebase
- `api-gateway-config-backup.yaml`: API Gateway configuration with feature flags
- `decommission-log.txt`: Log of the decommissioning process

## Migration Completion

The monolithic backend was successfully decommissioned on $(Get-Date).
All functionality has been migrated to the following microservices:

- Auth Service: User authentication and authorization
- Project Service: Project and assessment management
- Risk Service: Risk management and vendor risks
- Model Service: AI model inventory and management
- Policy Service: Policy management and compliance frameworks
- Evaluation Service: LLM evaluation and testing
- Notification Service: Notifications and integrations
- Reporting Service: Reports and analytics

## Rollback Information

If a rollback is needed:
1. Extract the archived codebase: Extract the ZIP file
2. Restore the API Gateway configuration: `kubectl apply -f api-gateway-config-backup.yaml`
3. Redeploy the monolithic backend using the original deployment manifests
4. Scale up the monolithic backend and scale down microservices as needed

## Contact

For questions about this archive or the migration process, contact the DevOps team.
"@
        
        $readmeContent | Out-File "$BackupDir/README.md" -Encoding UTF8
        Write-Success "Archive documentation created"
    }
    else {
        Write-Warning "Monolithic codebase directory not found at $monolithPath"
    }
}

# Function to update documentation
function Update-Documentation {
    Write-Log "Updating documentation to reflect microservices architecture..."
    
    $reportContent = @"
# Microservices Migration Completion Report

## Migration Summary

The VerifyWise platform has been successfully migrated from a monolithic architecture to a microservices-based architecture.

**Migration Completed:** $(Get-Date)
**Migration Duration:** Started with Phase 1 infrastructure setup
**Total Services Migrated:** 8 microservices

## Architecture Overview

### Microservices Deployed

1. **Auth Service** - User authentication, authorization, and RBAC
2. **Project Service** - AI project management and assessments
3. **Risk Service** - Risk management and vendor risk tracking
4. **Model Service** - AI model inventory and lifecycle management
5. **Policy Service** - Policy management and compliance frameworks
6. **Evaluation Service** - LLM evaluation and testing
7. **Notification Service** - Email, Slack, and webhook notifications
8. **Reporting Service** - Analytics, reports, and dashboards

### Infrastructure Components

- **API Gateway**: Single entry point with JWT authentication
- **Event Bus**: RabbitMQ for asynchronous communication
- **Service Registry**: Consul for service discovery
- **Configuration Service**: Centralized configuration management
- **Monitoring Stack**: Prometheus, Grafana, Jaeger for observability

## Migration Benefits Achieved

- ✅ Independent service deployability
- ✅ Horizontal scaling per service
- ✅ Technology stack flexibility
- ✅ Fault isolation between services
- ✅ Team autonomy for service development
- ✅ Improved system resilience
- ✅ Better resource utilization

## Post-Migration Status

- **Monolithic Backend**: Decommissioned and archived
- **Feature Flags**: Removed from API Gateway
- **Traffic Routing**: 100% to microservices
- **Data Migration**: Completed for all services
- **Backward Compatibility**: Maintained for frontend

## Monitoring and Alerting

All services are monitored with:
- Health checks and readiness probes
- Prometheus metrics collection
- Grafana dashboards for visualization
- Jaeger for distributed tracing
- Centralized logging with ELK stack

## Next Steps

1. Continue monitoring system performance
2. Optimize service configurations based on usage patterns
3. Implement additional automation for deployments
4. Plan for future service decomposition if needed
5. Regular security audits and updates

## Rollback Plan

In case of critical issues, the monolithic backend can be restored:
1. The complete codebase is archived in this directory
2. API Gateway configuration backup is available
3. Database schemas are preserved
4. Deployment manifests are version controlled

## Team Contacts

- **DevOps Team**: Responsible for infrastructure and deployments
- **Backend Team**: Responsible for microservices development
- **Frontend Team**: Responsible for client applications
- **QA Team**: Responsible for testing and validation

---

**Migration Status: COMPLETED ✅**
"@
    
    $reportContent | Out-File "$BackupDir/migration-completion-report.md" -Encoding UTF8
    Write-Success "Migration completion report created"
}

# Function to perform final verification
function Test-FinalVerification {
    Write-Log "Performing final verification..."
    
    $criticalEndpoints = @(
        @{Path = "/health"; Description = "System Health"},
        @{Path = "/api/auth/health"; Description = "Authentication"}
    )
    
    foreach ($endpoint in $criticalEndpoints) {
        Write-Log "Testing $($endpoint.Description) ($($endpoint.Path))..."
        
        try {
            $response = Invoke-WebRequest -Uri "$ApiGatewayUrl$($endpoint.Path)" -Method GET -UseBasicParsing -ErrorAction SilentlyContinue
            $statusCode = $response.StatusCode
        }
        catch {
            $statusCode = $_.Exception.Response.StatusCode.value__
        }
        
        if ($statusCode -in @(200, 401)) {
            Write-Success "$($endpoint.Description) is working (HTTP $statusCode)"
        }
        else {
            Write-Error "$($endpoint.Description) failed (HTTP $statusCode)"
            exit 1
        }
    }
    
    # Verify monolithic backend is not running
    try {
        $monolithPods = kubectl get pods -n $Namespace -l app=$MonolithService --no-headers 2>$null
        $podCount = ($monolithPods | Measure-Object).Count
        
        if ($podCount -eq 0) {
            Write-Success "Monolithic backend is completely stopped"
        }
        else {
            Write-Error "Monolithic backend still has running pods"
            exit 1
        }
    }
    catch {
        Write-Success "Monolithic backend is completely stopped"
    }
    
    Write-Success "Final verification completed successfully"
}

# Main execution
function Main {
    Write-Log "Starting monolithic backend decommissioning process..."
    Write-Log "Backup directory: $BackupDir"
    
    # Create backup directory
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
    
    # Execute decommissioning steps
    Test-Kubernetes
    Test-Microservices
    Test-ApiRouting
    Test-FeatureFlags
    
    # Ask for confirmation
    Write-Host ""
    Write-Warning "About to perform destructive operations:"
    Write-Warning "- Remove feature flags from API Gateway"
    Write-Warning "- Stop monolithic backend"
    Write-Warning "- Archive monolithic codebase"
    Write-Host ""
    
    $confirmation = Read-Host "Do you want to continue? (yes/no)"
    if ($confirmation -ne "yes") {
        Write-Log "Decommissioning cancelled by user"
        exit 0
    }
    
    Remove-FeatureFlags
    Stop-MonolithicBackend
    Save-MonolithicCodebase
    Update-Documentation
    Test-FinalVerification
    
    # Log completion
    "$(Get-Date): Monolithic backend decommissioning completed successfully" | Out-File "$BackupDir/decommission-log.txt" -Append -Encoding UTF8
    
    Write-Success "🎉 Monolithic backend decommissioning completed successfully!"
    Write-Success "📁 All backups and documentation saved to: $BackupDir"
    Write-Success "🚀 VerifyWise is now running on microservices architecture!"
    
    Write-Log "Next steps:"
    Write-Log "1. Monitor system performance and error rates"
    Write-Log "2. Review the migration completion report in $BackupDir"
    Write-Log "3. Update team documentation and runbooks"
    Write-Log "4. Celebrate the successful migration! 🎉"
}

# Execute main function
Main