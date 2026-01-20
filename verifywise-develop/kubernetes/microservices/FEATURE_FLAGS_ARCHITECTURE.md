# Feature Flags Architecture

## Overview

This document provides a visual representation of the feature flag architecture for the Auth Service migration.

## Architecture Diagram

```mermaid
graph TB
    Client[Client Application]
    Gateway[API Gateway<br/>OpenResty + Lua]
    ConfigMap[ConfigMap<br/>feature-flags]
    AuthService[Auth Service<br/>Microservice]
    Monolith[Monolithic Backend<br/>Legacy]
    
    Client -->|HTTP Request| Gateway
    ConfigMap -->|FEATURE_FLAG_AUTH_SERVICE_ENABLED| Gateway
    
    Gateway -->|flag = "true"| AuthService
    Gateway -->|flag = "false"| Monolith
    
    AuthService -->|Response| Gateway
    Monolith -->|Response| Gateway
    Gateway -->|Response| Client
    
    style Gateway fill:#4A90E2,color:#fff
    style ConfigMap fill:#F5A623,color:#fff
    style AuthService fill:#7ED321,color:#fff
    style Monolith fill:#D0021B,color:#fff
```

## Request Flow

### When Feature Flag is Enabled (true)

```mermaid
sequenceDiagram
    participant Client
    participant Gateway as API Gateway
    participant Config as ConfigMap
    participant Auth as Auth Service
    
    Client->>Gateway: POST /api/auth/login
    Gateway->>Config: Read FEATURE_FLAG_AUTH_SERVICE_ENABLED
    Config-->>Gateway: "true"
    Gateway->>Gateway: Route to auth_service
    Gateway->>Auth: Forward request
    Auth->>Auth: Process authentication
    Auth-->>Gateway: Return JWT token
    Gateway-->>Client: Return response
```

### When Feature Flag is Disabled (false)

```mermaid
sequenceDiagram
    participant Client
    participant Gateway as API Gateway
    participant Config as ConfigMap
    participant Monolith as Monolithic Backend
    
    Client->>Gateway: POST /api/auth/login
    Gateway->>Config: Read FEATURE_FLAG_AUTH_SERVICE_ENABLED
    Config-->>Gateway: "false"
    Gateway->>Gateway: Route to monolith_backend
    Gateway->>Monolith: Forward request
    Monolith->>Monolith: Process authentication
    Monolith-->>Gateway: Return JWT token
    Gateway-->>Client: Return response
```

## Feature Flag Toggle Flow

```mermaid
stateDiagram-v2
    [*] --> CheckFlag: Request arrives
    CheckFlag --> AuthService: flag = "true"
    CheckFlag --> Monolith: flag = "false"
    
    AuthService --> ProcessAuth: Process request
    Monolith --> ProcessAuth: Process request
    
    ProcessAuth --> ReturnResponse: Generate response
    ReturnResponse --> [*]: Send to client
```

## Component Interaction

```mermaid
graph LR
    subgraph "Kubernetes Cluster"
        subgraph "Configuration"
            CM[ConfigMap<br/>feature-flags]
            Secret[Secret<br/>auth-service-secrets]
        end
        
        subgraph "API Gateway"
            NGINX[OpenResty/NGINX]
            Lua[Lua Scripts]
            JWT[JWT Validator]
        end
        
        subgraph "Services"
            AS[Auth Service<br/>Pods]
            MB[Monolith Backend<br/>Pods]
        end
        
        CM --> NGINX
        Secret --> NGINX
        NGINX --> Lua
        Lua --> JWT
        
        Lua -->|Route| AS
        Lua -->|Route| MB
    end
```

## Routing Decision Logic

```mermaid
flowchart TD
    Start[Request Received] --> CheckPath{Check Path}
    CheckPath -->|/api/auth/*| CheckFlag
    CheckPath -->|/api/users/*| CheckFlag
    CheckPath -->|Other paths| OtherService[Route to Other Service]
    
    CheckFlag{Check Feature Flag} -->|true| AuthService[Route to Auth Service]
    CheckFlag{false} -->|false| Monolith[Route to Monolith]
    
    AuthService --> ValidateJWT{JWT Required?}
    Monolith --> ValidateJWT
    
    ValidateJWT -->|Yes| CheckToken{Valid Token?}
    ValidateJWT -->|No| Forward[Forward Request]
    
    CheckToken -->|Yes| AddHeaders[Add User Headers]
    CheckToken -->|No| Return401[Return 401 Unauthorized]
    
    AddHeaders --> Forward
    Forward --> Response[Return Response]
    
    style CheckFlag fill:#F5A623,color:#fff
    style AuthService fill:#7ED321,color:#fff
    style Monolith fill:#D0021B,color:#fff
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Namespace: verifywise-dev"
        subgraph "API Gateway Deployment"
            GW1[Gateway Pod 1]
            GW2[Gateway Pod 2]
        end
        
        subgraph "Auth Service Deployment"
            AS1[Auth Service Pod 1]
            AS2[Auth Service Pod 2]
        end
        
        subgraph "Monolith Deployment"
            MB1[Monolith Pod 1]
            MB2[Monolith Pod 2]
        end
        
        subgraph "Configuration"
            CM[ConfigMap<br/>feature-flags]
            SEC[Secret<br/>JWT Keys]
        end
        
        subgraph "Data Layer"
            AuthDB[(Auth DB)]
            MonoDB[(Monolith DB)]
        end
        
        CM -.->|Env Var| GW1
        CM -.->|Env Var| GW2
        SEC -.->|Env Var| GW1
        SEC -.->|Env Var| GW2
        
        GW1 -->|Route| AS1
        GW1 -->|Route| AS2
        GW1 -->|Route| MB1
        GW1 -->|Route| MB2
        
        GW2 -->|Route| AS1
        GW2 -->|Route| AS2
        GW2 -->|Route| MB1
        GW2 -->|Route| MB2
        
        AS1 --> AuthDB
        AS2 --> AuthDB
        MB1 --> MonoDB
        MB2 --> MonoDB
    end
```

## Feature Flag Management

```mermaid
flowchart LR
    Admin[Administrator] -->|Run Script| Script[toggle-feature-flag.sh]
    Script -->|kubectl patch| CM[ConfigMap]
    CM -->|Update| Env[Environment Variable]
    Env -->|Trigger| Restart[Rollout Restart]
    Restart -->|Update| Pods[API Gateway Pods]
    Pods -->|New Config| Active[Active Routing]
    
    style Script fill:#4A90E2,color:#fff
    style CM fill:#F5A623,color:#fff
    style Active fill:#7ED321,color:#fff
```

## Testing Flow

```mermaid
flowchart TD
    Start[Start Testing] --> Enable[Enable Auth Service]
    Enable --> TestAuth[Run Auth Service Tests]
    TestAuth --> RecordAuth[Record Results]
    
    RecordAuth --> Disable[Disable Auth Service]
    Disable --> TestMono[Run Monolith Tests]
    TestMono --> RecordMono[Record Results]
    
    RecordMono --> Compare{Compare Results}
    Compare -->|Both Pass| Success[✓ Tests Pass]
    Compare -->|Any Fail| Failure[✗ Tests Fail]
    
    Success --> Restore[Restore Original State]
    Failure --> Restore
    Restore --> End[End Testing]
    
    style Enable fill:#7ED321,color:#fff
    style Disable fill:#D0021B,color:#fff
    style Success fill:#7ED321,color:#fff
    style Failure fill:#D0021B,color:#fff
```

## Rollback Procedure

```mermaid
flowchart TD
    Issue[Issue Detected] --> Immediate{Immediate Action}
    Immediate -->|Yes| Disable[Disable Feature Flag]
    Immediate -->|No| Investigate[Investigate Issue]
    
    Disable --> Patch[kubectl patch ConfigMap]
    Patch --> Restart[Restart Gateway Pods]
    Restart --> Verify[Verify Monolith Working]
    
    Verify -->|Success| Monitor[Monitor for 15 min]
    Verify -->|Failure| Escalate[Escalate to Team]
    
    Monitor --> Stable{System Stable?}
    Stable -->|Yes| Document[Document Incident]
    Stable -->|No| Escalate
    
    Document --> End[Incident Resolved]
    
    style Issue fill:#D0021B,color:#fff
    style Disable fill:#F5A623,color:#fff
    style Verify fill:#4A90E2,color:#fff
    style End fill:#7ED321,color:#fff
```

## Monitoring Dashboard

```mermaid
graph TB
    subgraph "Monitoring Stack"
        Prom[Prometheus]
        Graf[Grafana]
        Logs[Loki/ELK]
    end
    
    subgraph "Metrics"
        M1[Request Rate]
        M2[Error Rate]
        M3[Response Time]
        M4[Service Health]
    end
    
    subgraph "Services"
        GW[API Gateway]
        AS[Auth Service]
        MB[Monolith]
    end
    
    GW --> Prom
    AS --> Prom
    MB --> Prom
    
    GW --> Logs
    AS --> Logs
    MB --> Logs
    
    Prom --> M1
    Prom --> M2
    Prom --> M3
    Prom --> M4
    
    M1 --> Graf
    M2 --> Graf
    M3 --> Graf
    M4 --> Graf
    
    Logs --> Graf
```

## Key Components

### 1. ConfigMap (feature-flags)
- Stores feature flag values
- Namespace: `verifywise-dev`
- Key: `auth-service-enabled`
- Values: `"true"` or `"false"`

### 2. API Gateway
- Technology: OpenResty (NGINX + Lua)
- Reads feature flag from environment
- Routes based on flag value
- Validates JWT tokens
- Forwards user context headers

### 3. Auth Service
- New microservice implementation
- Handles authentication and authorization
- Issues JWT tokens
- Manages user data

### 4. Monolithic Backend
- Legacy implementation
- Fallback option
- Maintains backward compatibility
- Shares JWT secret with Auth Service

## Benefits

1. **Zero-Downtime Migration**: Switch between implementations without downtime
2. **Quick Rollback**: Instant rollback if issues arise (< 30 seconds)
3. **A/B Testing**: Test new implementation with subset of users
4. **Gradual Rollout**: Incrementally shift traffic to new service
5. **Risk Mitigation**: Reduce risk of migration failures
6. **Backward Compatibility**: Maintain existing functionality

## Related Documentation

- [Feature Flags Guide](./FEATURE_FLAGS_GUIDE.md)
- [Feature Flags Quick Reference](./FEATURE_FLAGS_QUICK_REFERENCE.md)
- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Task 17 Implementation Summary](./TASK_17_IMPLEMENTATION_SUMMARY.md)
